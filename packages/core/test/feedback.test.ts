import { beforeEach, describe, expect, it, vi } from "vitest";
import { createSnow, MemoryFiles } from "@snow/core";
import { inUse, SnowError, type Api, type Rate } from "@snow/shared";
import { review, reviewed, ReviewReply } from "../src/content/review.ts";
import { CardsReply, QuestionsReply } from "../src/content/schemas.ts";
import { CheckReply } from "../src/customise/check.ts";
import { PatternReply } from "../src/feedback/learn.ts";
import { FakeAi } from "./fake-ai.ts";

let ai: FakeAi, snow: Api, topic: string;
beforeEach(async () => {
  ai = new FakeAi();
  snow = createSnow({
    files: new MemoryFiles(), connections: { list: async () => [{ id: "a", name: "a", about: "", setup: "installed", ready: true, detail: "", models: [] }], connect: async () => ({}), disconnect: async () => {}, open: async () => ai },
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

describe("what the agent learns for snow.md", () => {
  const rateFive = async () => { for (const [i, item] of [...await snow.questions(topic), ...await snow.cards(topic)].slice(0, 5).entries()) { const rating = { what: i < 4 ? "questions" as const : "cards" as const, id: item.id }; await snow.rate(topic, { ...rating, good: null }); await snow.rate(topic, { ...rating, good: false, why: "easy" }); } };
  const line = "Ask harder questions.", why = "Five were too easy.";
  beforeEach(async () => { await build(); ai.pattern = { line: "Ask harder\nquestions.", why }; ai.calls = []; });
  it("comes only after enough ratings, goes below what is there, and through the same check", async () => {
    await snow.saveSnowMd("Short ones.");
    ai.calls = [];
    await snow.rate(topic, { what: "cards", id: (await snow.cards(topic))[1]!.id, good: true });
    expect(await snow.learned()).toEqual([]);
    expect(ai.calls).toEqual([]);
    await rateFive();
    expect(await snow.learned()).toEqual([{ line, why }]);
    expect(await snow.learned()).toEqual([{ line, why }]);
    expect(ai.asked(PatternReply)).toHaveLength(1);
    expect(ai.asked(CheckReply)).toHaveLength(1);
    expect(await snow.snowMd()).toMatchObject({ text: `Short ones.\n${line}`, inUse: `Short ones.\n${line}` });
  });
  it("can be undone without an AI, and then it doesn't come back", async () => {
    await snow.saveSnowMd("Short ones.");
    await rateFive(); await snow.learned();
    ai.calls = [];
    expect(await snow.unlearn(line)).toMatchObject({ text: "Short ones.", inUse: "Short ones." });
    expect(ai.calls).toEqual([]);
    expect(await snow.learned()).toEqual([]);
    await rateFive(); await snow.learned();
    expect(ai.asked(PatternReply).at(-1)!.prompt).toContain(`don't come back with them: "${line}"`);
  });
  it("takes out only its own lines", async () => {
    await snow.saveSnowMd("Short ones.");
    expect(await snow.unlearn("Short ones.")).toMatchObject({ text: "Short ones." });
  });
  it("counts a line that the student deletes by hand as undone", async () => {
    await rateFive(); await snow.learned();
    await snow.saveSnowMd("Short ones.");
    expect(await snow.learned()).toEqual([]);
    await rateFive(); await snow.learned();
    expect(ai.asked(PatternReply).at(-1)!.prompt).toContain(line);
  });
  it("waits while snow.md has something to put right, and isn't used if it breaks a guideline", async () => {
    ai.problems = [{ line: "Rude.", guideline: 1, why: "No." }];
    await snow.saveSnowMd("Rude.");
    await rateFive();
    expect(await snow.learned()).toEqual([]);
    expect((await snow.snowMd()).text).toBe("Rude.");
    ai.problems = [];
    await snow.saveSnowMd("Short ones.");
    ai.problems = [{ line, guideline: 1, why: "No." }];
    expect(await snow.learned()).toEqual([]);
    expect(await snow.snowMd()).toEqual({ text: "Short ones.", inUse: "Short ones.", refused: [] });
    expect(ai.asked(PatternReply)).toHaveLength(1);
  });
  it("keeps the newest eight", async () => {
    for (let n = 1; n <= 9; n++) { ai.pattern = { line: `Line ${n}.`, why }; await rateFive(); await snow.learned(); }
    expect((await snow.snowMd()).inUse).toBe([2, 3, 4, 5, 6, 7, 8, 9].map((n) => `Line ${n}.`).join("\n"));
    expect((await snow.learned()).map((l) => l.line)).toEqual([2, 3, 4, 5, 6, 7, 8, 9].map((n) => `Line ${n}.`));
  });
  it("stays away when it is turned off, when there is no pattern and when the AI fails", async () => {
    await rateFive();
    await snow.saveSettings({ suggestions: false });
    expect(await snow.learned()).toEqual([]);
    expect(ai.calls).toEqual([]);
    await snow.saveSettings({ suggestions: true });
    vi.spyOn(ai, "generate").mockRejectedValueOnce(new SnowError("Your plan is used up.", "limit"));
    expect(await snow.learned()).toEqual([]);
    ai.pattern = { line: "", why: "" };
    expect(await snow.learned()).toEqual([]);
    expect(await snow.learned()).toEqual([]);
    expect(ai.asked(PatternReply)).toHaveLength(1);
  });
});
