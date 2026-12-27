import { beforeAll, describe, expect, it } from "vitest";
import type { Api } from "@slate/shared";
import type { Pace } from "../src/preview-ai.ts";
import { createPreview } from "../src/preview.ts";
import { databases, samples } from "../src/samples/index.ts";

const pace: Pace = { mark: 0, word: 0, questions: 0, part: 0, partsAtOnce: Infinity };
const text = (data: string) => ({ name: "notes.txt", type: "text/plain", data: new TextEncoder().encode(data) });

describe("the sample topics", () => {
  let api: Api;
  beforeAll(async () => { api = await createPreview({ samples, pace }); });

  it.each(samples.map((s) => [s.name, s] as const))("%s gets through the real builder whole", async (_, sample) => {
    const { id } = (await api.topics()).find((t) => t.name === sample.name)!, { build, gaps } = await api.topic(id);
    expect(build).toMatchObject({ state: "done" });
    expect(gaps).toEqual([]);
    const concepts = sample.categories.flatMap((c) => c.concepts), wanted = concepts.flatMap((x) => x.ideas).flatMap((i) => i.questions);
    expect(await api.questions(id)).toHaveLength(wanted.length);
    expect((await api.cards(id)).filter((c) => !c.ideaId)).toHaveLength(concepts.reduce((n, x) => n + x.cards.length, 0));
    const links = (await api.notes(id)).flatMap((n) => [...n.blocks, ...n.related]).flatMap((b) => "sourceUrl" in b && b.sourceUrl ? [b.sourceUrl] : []);
    const written = sample.categories.flatMap((c) => [...(c.intro ?? []), ...c.concepts.flatMap((x) => x.notes), ...c.related]).flatMap((b) => "sourceUrl" in b && b.sourceUrl ? [b.sourceUrl] : []);
    expect(links).toEqual(written);
  });

  it("don't always have the right option in the same place", async () => {
    const attempts = (await Promise.all((await api.topics()).map((t) => api.attempts(t.id)))).flat();
    expect(new Set(attempts.flatMap((a) => a.answerIndex ?? []))).toEqual(new Set([0, 1, 2, 3]));
  });

  it("have a history: weak spots, tests that went better and better, a chat, and a session left part way", async () => {
    const id = "computer-networks", { categories, coverage } = await api.progress(id);
    expect(coverage).toEqual({ covered: 7, total: 9 });
    const mastery = new Map(categories.flatMap((c) => c.concepts).map((c) => [c.name, c.mastery]));
    expect(mastery.get("Congestion control")).toBeLessThan(0.5);
    expect(mastery.get("DNS")).toBe(0);
    const tests = (await api.sessions(id)).filter((s) => s.mode === "test").sort((a, b) => a.startedAt.localeCompare(b.startedAt)), attempts = await api.attempts(id);
    const marks = tests.map((t) => attempts.filter((a) => t.attemptIds.includes(a.id)).reduce((n, a) => n + a.awarded, 0));
    expect(marks).toHaveLength(2);
    expect(marks[1]).toBeGreaterThan(marks[0]!);
    expect((await api.chat(id)).length).toBeGreaterThanOrEqual(4);
    const open = (await api.currentSession(id, "smart"))!;
    expect(open.position).toBeGreaterThan(0);
    expect(open.steps[open.position]).toBeDefined();
    expect(Math.max(...attempts.map((a) => Date.parse(a.at)))).toBeLessThan(Date.now());
  });
});

describe("the pretend AI", () => {
  let api: Api;
  const id = "computer-networks";
  beforeAll(async () => { api = await createPreview({ samples: samples.slice(0, 1), pace }); });

  it("answers from the notes, word by word, and says that it is a preview", async () => {
    let streamed = "";
    const reply = await api.ask(id, "Can you explain slow start?", { onText: (piece) => { streamed += piece; } });
    expect(streamed).toBe(reply);
    expect(reply).toMatch(/doubles every round trip[\s\S]*This is the preview/);
  });
  it("adds prepared questions through the app's own route, and says when there are none left", async () => {
    const before = await api.questions(id);
    expect(await api.ask(id, "Give me more questions on Subnets")).toMatch(/^I've added \d questions? on Network layer/);
    const known = new Set(before.map((q) => q.id)), added = (await api.questions(id)).filter((q) => !known.has(q.id));
    expect(new Set(added.map((q) => q.conceptId))).toEqual(new Set(["subnets"]));
    await expect(api.ask(id, "Give me more questions on Subnets")).rejects.toThrow("The preview has nothing more on Subnets");
  });
  it("adds flashcards made from the questions, once", async () => {
    const before = (await api.cards(id)).length, added = await api.writeMore(id, { what: "cards" });
    expect(added).toBeGreaterThan(0);
    expect(await api.cards(id)).toHaveLength(before + added);
    expect(await api.writeMore(id, { what: "cards" })).toBe(0);
  });
  it("asks what new material is for", async () => {
    const topic = await api.createTopic("Week 1");
    await api.addText(topic.id, "a b c");
    expect(await api.doubt(topic.id)).toMatchObject({ question: expect.stringContaining("The preview has no AI") });
  });
  it("keeps material it can't read, makes nothing up and says why", async () => {
    const topic = await api.createTopic("My notes");
    await api.addFile(topic.id, text("Photosynthesis turns light into sugar."));
    await api.build(topic.id);
    await expect.poll(async () => (await api.topic(topic.id)).build).toMatchObject({ state: "failed", error: expect.stringContaining("The preview has no AI") });
    expect((await api.topic(topic.id)).sources).toHaveLength(1);
    expect(await api.questions(topic.id)).toEqual([]);
    await expect(api.addFile(topic.id, { name: "slides.pdf", type: "application/pdf", data: new Uint8Array([0x25, 0x50, 0x44, 0x46, 0, 0xff, 0xfe]) })).rejects.toThrow("only opens plain text files");
  });
});

it("is still preparing one topic when it opens, and finishes it", async () => {
  const api = await createPreview({ samples: [], preparing: [databases], pace: { ...pace, part: 50, partsAtOnce: 2 } });
  const status = async () => (await api.topic("databases")).build;
  expect((await status()).state).toBe("running");
  await expect.poll(status, { timeout: 5_000 }).toMatchObject({ state: "done" });
  expect(await api.questions("databases")).not.toHaveLength(0);
});
