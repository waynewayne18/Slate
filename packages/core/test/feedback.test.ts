import { beforeEach, describe, expect, it, vi } from "vitest";
import { createSlate, MemoryFiles } from "@slate/core";
import { inUse, type Api, type Rate } from "@slate/shared";
import { review, reviewed, ReviewReply } from "../src/content/review.ts";
import { CardsReply, QuestionsReply } from "../src/content/schemas.ts";
import { SuggestionReply } from "../src/feedback/learn.ts";
import { FakeAi } from "./fake-ai.ts";

let ai: FakeAi, slate: Api, topic: string;
beforeEach(async () => {
  ai = new FakeAi();
  slate = createSlate({
    files: new MemoryFiles(), connections: { list: async () => [{ id: "a", name: "a", about: "", setup: "installed", ready: true, detail: "", models: [] }], connect: async () => ({}), disconnect: async () => {}, open: async () => ai },
    readUpload: async () => ({ text: "", type: "text/plain" }), makePdf: async () => new Uint8Array(), findImage: async () => undefined, findRelease: async () => undefined, version: "0.9.0",
  });
  topic = (await slate.createTopic("Networks")).id;
  await slate.addText(topic, "TCP and UDP");
});
const build = async () => { await slate.build(topic); await vi.waitFor(async () => expect((await slate.topic(topic)).build.state).toBe("done")); };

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
    await slate.saveSettings({ checkQuestions: true });
    ai.weak = [{ number: 1, problem: "unclear", better: [] }];
    expect(await slate.rewrite(topic, { what: "questions", request: "clearer" })).toBeLessThan(4);
    expect(ai.asked(ReviewReply).length).toBeGreaterThan(0);
    ai.failOn = ReviewReply;
    expect(await slate.rewrite(topic, { what: "questions", request: "clearer" })).toBe(4);
  });
});

describe("thumbs up and down", () => {
  const rate = (what: Rate["what"], id: string, good: Rate["good"], why?: Rate["why"]) => slate.rate(topic, { what, id, good, ...(why ? { why } : {}) });
  it("takes a question out of use at once, without an AI, and fills the gap the next time more are written", async () => {
    await build();
    const [first] = await slate.questions(topic);
    ai.calls = [];
    await rate("questions", first!.id, false, "easy");
    expect(ai.calls).toEqual([]);
    expect((await slate.topic(topic)).gaps).toHaveLength(1);
    expect((await slate.startSession(topic, "smart", { questions: "all" })).steps.some((s) => s.kind === "question" && s.questionId === first!.id)).toBe(false);
    ai.calls = [];
    await slate.writeMore(topic, { what: "questions" });
    expect(ai.asked(QuestionsReply)[0]!.prompt).toMatch(/They didn't like:\n- .* \(too easy\)/);
  });
  it("can be taken back, and changed from down to up", async () => {
    await build();
    const card = (await slate.cards(topic))[0]!;
    await rate("cards", card.id, false);
    expect(inUse(await slate.cards(topic)).some((c) => c.id === card.id)).toBe(false);
    await rate("cards", card.id, true);
    expect(inUse(await slate.cards(topic)).some((c) => c.id === card.id)).toBe(true);
    await rate("cards", card.id, null);
    expect(await slate.ratings(topic)).toEqual([]);
  });
  it("doesn't bring back a question that was written again since", async () => {
    await build();
    const old = (await slate.questions(topic))[0]!;
    await slate.rewrite(topic, { what: "questions", request: "harder" });
    await rate("questions", old.id, true);
    expect((await slate.questions(topic)).find((q) => q.id === old.id)!.retired).toBe(true);
  });
  it("tells the AI only about this topic and this kind, and nothing while it is turned off", async () => {
    await build();
    await rate("questions", (await slate.questions(topic))[0]!.id, true);
    await rate("notes", "transport-layer", false, "vague");
    ai.calls = [];
    await slate.writeMore(topic, { what: "cards" });
    expect(ai.asked(CardsReply)[0]!.prompt).not.toContain("The student rated");
    await slate.rewrite(topic, { what: "notes", request: "shorter" });
    expect(ai.calls.at(-1)!.prompt).toContain('- "Transport layer" (too vague)');
    await slate.saveSettings({ ratings: false });
    await slate.rewrite(topic, { what: "notes", request: "shorter" });
    expect(ai.calls.at(-1)!.prompt).not.toContain("The student rated");
  });
});

describe("a suggestion for slate.md", () => {
  const rateFive = async () => { for (const [i, item] of [...await slate.questions(topic), ...await slate.cards(topic)].slice(0, 5).entries()) await slate.rate(topic, { what: i < 4 ? "questions" : "cards", id: item.id, good: false, why: "easy" }); };
  beforeEach(async () => { await build(); ai.pattern = { line: "Ask harder\nquestions.", why: "Five were too easy." }; ai.calls = []; });
  it("comes only after enough ratings, and waits for an answer without asking again", async () => {
    await slate.rate(topic, { what: "cards", id: (await slate.cards(topic))[1]!.id, good: true });
    expect(await slate.suggestion()).toBeNull();
    expect(ai.calls).toEqual([]);
    await rateFive();
    const suggested = { line: "Ask harder questions.", why: "Five were too easy." };
    expect(await slate.suggestion()).toEqual(suggested);
    expect(await slate.suggestion()).toEqual(suggested);
    expect(ai.asked(SuggestionReply)).toHaveLength(1);
    expect((await slate.slateMd()).inUse).toBe("");
  });
  it("goes into slate.md only when the student says so, and through the same check", async () => {
    await slate.saveSlateMd("Short ones.");
    await rateFive(); await slate.suggestion();
    expect(await slate.settleSuggestion(true)).toMatchObject({ inUse: "Short ones.\nAsk harder questions." });
    expect(await slate.suggestion()).toBeNull();
  });
  it("isn't made again once it was turned down", async () => {
    await rateFive(); await slate.suggestion();
    expect(await slate.settleSuggestion(false)).toMatchObject({ text: "" });
    for (const { id } of await slate.cards(topic)) await slate.rate(topic, { what: "cards", id, good: null });
    for (const q of await slate.questions(topic)) { await slate.rate(topic, { what: "questions", id: q.id, good: null }); await slate.rate(topic, { what: "questions", id: q.id, good: false }); }
    for (const { id } of await slate.cards(topic)) await slate.rate(topic, { what: "cards", id, good: false });
    await slate.suggestion();
    expect(ai.asked(SuggestionReply).at(-1)!.prompt).toContain('don\'t suggest them again: "Ask harder questions."');
  });
  it("stays away when it is turned off, or when there is no pattern", async () => {
    await rateFive();
    await slate.saveSettings({ suggestions: false });
    expect(await slate.suggestion()).toBeNull();
    expect(ai.calls).toEqual([]);
    await slate.saveSettings({ suggestions: true });
    ai.pattern = { line: "", why: "" };
    expect(await slate.suggestion()).toBeNull();
    expect(await slate.suggestion()).toBeNull();
    expect(ai.asked(SuggestionReply)).toHaveLength(1);
  });
});
