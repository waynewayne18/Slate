import { beforeEach, describe, expect, it, vi } from "vitest";
import { createSnow, MemoryFiles } from "@snow/core";
import { inUse, type Api, type Rate } from "@snow/shared";
import { review, reviewed, ReviewReply } from "../src/content/review.ts";
import { CardsReply, QuestionsReply } from "../src/content/schemas.ts";
import { SuggestionReply } from "../src/feedback/learn.ts";
import { FakeAi, noCredits } from "./fake-ai.ts";

let ai: FakeAi, snow: Api, topic: string;
beforeEach(async () => {
  ai = new FakeAi();
  snow = createSnow({
    files: new MemoryFiles(), connections: { list: async () => [{ id: "a", name: "a", about: "", setup: "installed", ready: true, detail: "", models: [] }], connect: async () => ({}), disconnect: async () => {}, ...noCredits, open: async () => ai },
    readUpload: async () => ({ text: "", type: "text/plain" }), makePdf: async () => new Uint8Array(), findImage: async () => undefined, findRelease: async () => undefined, version: "0.9.0",
  });
  topic = (await snow.createTopic("Networks")).id;
  await snow.addText(topic, "TCP and UDP");
});
const build = async () => { await snow.build(topic); await vi.waitFor(async () => expect((await snow.topic(topic)).build.state).toBe("done")); };

describe("the second reading of new questions", () => {
  const variant = (prompt: string) => ({ type: "written" as const, difficulty: "easy" as const, prompt, options: [], answerIndex: -1, markScheme: [{ point: "p", marks: 1 }], modelAnswer: "m", figure: { kind: "none" as const, value: "", alt: "" } });
  const written = { ideas: [{ concept: "A", idea: "one", variants: [variant("1"), variant("2")] }, { concept: "B", idea: "two", variants: [variant("3")] }] };
  it("repairs the weak ones, drops those past repair and leaves the rest alone", () => {
    const after = reviewed(written, { weak: [{ number: 2, problem: "", better: [variant("2, but clear")] }, { number: 3, problem: "", better: [] }, { number: 99, problem: "", better: [variant("extra")] }] });
    expect(after.ideas.map((i) => i.variants.map((v) => v.prompt))).toEqual([["1", "2, but clear"]]);
    expect(reviewed(written, { weak: [] })).toEqual(written);
    expect(review({ id: "c", name: "C", concepts: [] }, written, ["old one"]).prompt).toMatch(/"number":3[\s\S]*old one/);
  });
  it("only happens when it is turned on, and isn't missed when it fails", async () => {
    await build();
    expect(ai.asked(ReviewReply)).toEqual([]);
    await snow.saveSettings({ checkQuestions: true });
    ai.weak = [{ number: 1, problem: "unclear", better: [] }];
    expect(await snow.rewrite(topic, { what: "questions", request: "clearer" })).toBeLessThan(4);
    expect(ai.asked(ReviewReply).length).toBeGreaterThan(0);
    ai.failOn = ReviewReply;
    expect(await snow.rewrite(topic, { what: "questions", request: "clearer" })).toBe(4);
  });
});

describe("thumbs up and down", () => {
  const rate = (what: Rate["what"], id: string, good: Rate["good"], why?: Rate["why"]) => snow.rate(topic, { what, id, good, ...(why ? { why } : {}) });
  it("takes a question out of use at once, without an AI, and tells the AI why the next time more are written", async () => {
    await build();
    const [first] = await snow.questions(topic);
    ai.calls = [];
    await rate("questions", first!.id, false, "easy");
    expect(ai.calls).toEqual([]);
    expect((await snow.topic(topic)).made.questions).toBe(3);
    expect((await snow.startSession(topic, "smart", { questions: "all" })).steps.some((s) => s.kind === "question" && s.questionId === first!.id)).toBe(false);
    ai.calls = [];
    await snow.writeMore(topic, { what: "questions" });
    expect(ai.asked(QuestionsReply)[0]!.prompt).toMatch(/They didn't like:\n- .* \(too easy\)/);
  });
  it("can be taken back, and changed from down to up", async () => {
    await build();
    const card = (await snow.cards(topic))[0]!;
    await rate("cards", card.id, false);
    expect(inUse(await snow.cards(topic)).some((c) => c.id === card.id)).toBe(false);
    await rate("cards", card.id, true);
    expect(inUse(await snow.cards(topic)).some((c) => c.id === card.id)).toBe(true);
    await rate("cards", card.id, null);
    expect(await snow.ratings(topic)).toEqual([]);
  });
  it("doesn't bring back a question that was written again since", async () => {
    await build();
    const old = (await snow.questions(topic))[0]!;
    await snow.rewrite(topic, { what: "questions", request: "harder" });
    await rate("questions", old.id, true);
    expect((await snow.questions(topic)).find((q) => q.id === old.id)!.retired).toBe(true);
  });
  it("tells the AI only about this topic and this kind, and nothing while it is turned off", async () => {
    await build();
    await rate("questions", (await snow.questions(topic))[0]!.id, true);
    await rate("notes", "transport-layer", false, "vague");
    ai.calls = [];
    await snow.writeMore(topic, { what: "cards" });
    expect(ai.asked(CardsReply)[0]!.prompt).not.toContain("The student rated");
    await snow.rewrite(topic, { what: "notes", request: "shorter" });
    expect(ai.calls.at(-1)!.prompt).toContain('- "Transport layer" (too vague)');
    await snow.saveSettings({ ratings: false });
    await snow.rewrite(topic, { what: "notes", request: "shorter" });
    expect(ai.calls.at(-1)!.prompt).not.toContain("The student rated");
  });
});

describe("a suggestion for snow.md", () => {
  const rateFive = async () => { for (const [i, item] of [...await snow.questions(topic), ...await snow.cards(topic)].slice(0, 5).entries()) await snow.rate(topic, { what: i < 4 ? "questions" : "cards", id: item.id, good: false, why: "easy" }); };
  beforeEach(async () => { await build(); ai.pattern = { line: "Ask harder\nquestions.", why: "Five were too easy." }; ai.calls = []; });
  it("comes only after enough ratings, and waits for an answer without asking again", async () => {
    await snow.rate(topic, { what: "cards", id: (await snow.cards(topic))[1]!.id, good: true });
    expect(await snow.suggestion()).toBeNull();
    expect(ai.calls).toEqual([]);
    await rateFive();
    const suggested = { line: "Ask harder questions.", why: "Five were too easy." };
    expect(await snow.suggestion()).toEqual(suggested);
    expect(await snow.suggestion()).toEqual(suggested);
    expect(ai.asked(SuggestionReply)).toHaveLength(1);
    expect((await snow.snowMd()).inUse).toBe("");
  });
  it("goes into snow.md only when the student says so, and through the same check", async () => {
    await snow.saveSnowMd("Short ones.");
    await rateFive(); await snow.suggestion();
    expect(await snow.settleSuggestion(true)).toMatchObject({ inUse: "Short ones.\nAsk harder questions." });
    expect(await snow.suggestion()).toBeNull();
  });
  it("isn't made again once it was turned down", async () => {
    await rateFive(); await snow.suggestion();
    expect(await snow.settleSuggestion(false)).toMatchObject({ text: "" });
    for (const { id } of await snow.cards(topic)) await snow.rate(topic, { what: "cards", id, good: null });
    for (const q of await snow.questions(topic)) { await snow.rate(topic, { what: "questions", id: q.id, good: null }); await snow.rate(topic, { what: "questions", id: q.id, good: false }); }
    for (const { id } of await snow.cards(topic)) await snow.rate(topic, { what: "cards", id, good: false });
    await snow.suggestion();
    expect(ai.asked(SuggestionReply).at(-1)!.prompt).toContain('don\'t suggest them again: "Ask harder questions."');
  });
  it("stays away when it is turned off, or when there is no pattern", async () => {
    await rateFive();
    await snow.saveSettings({ suggestions: false });
    expect(await snow.suggestion()).toBeNull();
    expect(ai.calls).toEqual([]);
    await snow.saveSettings({ suggestions: true });
    ai.pattern = { line: "", why: "" };
    expect(await snow.suggestion()).toBeNull();
    expect(await snow.suggestion()).toBeNull();
    expect(ai.asked(SuggestionReply)).toHaveLength(1);
  });
});
