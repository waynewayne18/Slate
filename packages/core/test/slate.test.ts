import { beforeEach, expect, it, vi } from "vitest";
import { createSlate, MemoryFiles } from "@slate/core";
import { reportPage, SlateError, type Api, type ConnectionInfo, type Release } from "@slate/shared";
import { CardsReply, DoubtReply, OutlineReply, QuestionsReply } from "../src/content/schemas.ts";
import { FakeAi } from "./fake-ai.ts";

let ai: FakeAi, slate: Api, topic: string, ways: ConnectionInfo[], opened: string[], bugs: unknown[], release: Release | undefined;
const way = (id: string, ready: boolean): ConnectionInfo => ({ id, name: id, about: "", setup: "installed", ready, detail: "", models: [] });
const built = async (state: string) => vi.waitFor(async () => expect((await slate.topic(topic)).build.state).toBe(state));

beforeEach(async () => {
  ai = new FakeAi(); ways = [way("phone", false), way("laptop", true)]; opened = []; bugs = []; release = undefined;
  slate = createSlate(deps());
  topic = (await slate.createTopic("Computer networks")).id;
  await slate.addText(topic, "TCP and UDP");
});
const deps = (): Parameters<typeof createSlate>[0] => ({
  files: new MemoryFiles(),
  connections: { list: async () => ways, connect: async () => ({}), disconnect: async () => {}, open: async (id) => { opened.push(id); return ai; } },
  readUpload: async () => ({ text: "", type: "text/plain" }), makePdf: async () => new Uint8Array(), findImage: async () => undefined, findRelease: async () => release, version: "0.9.0", onBug: (error) => bugs.push(error),
});

it("uses the AI that was picked, or else the first that is ready", async () => {
  await slate.ask(topic, "Why?");
  await slate.saveSettings({ connection: "phone" });
  await slate.ask(topic, "Why?");
  expect(opened).toEqual(["laptop", "phone"]);
});
it("tells of a version only when it is newer than this one", async () => {
  expect(await slate.lookForUpdate()).toEqual({ version: "0.9.0" });
  release = { version: "0.9.0", page: "" };
  expect(await slate.lookForUpdate()).toEqual({ version: "0.9.0" });
  release = { version: "0.10.0", page: "" };
  expect(await slate.lookForUpdate()).toEqual({ version: "0.9.0", newer: release });
});
it("leaves updates to the Microsoft Store in a copy that came from there", async () => {
  const findRelease = vi.fn(async () => ({ version: "2.0.0", page: "" }));
  const bought = createSlate({ ...deps(), findRelease, store: true });
  expect(await bought.about()).toEqual({ version: "0.9.0", store: true });
  expect(await bought.lookForUpdate()).toEqual({ version: "0.9.0" });
  expect(findRelease).not.toHaveBeenCalled();
});
it("puts what an AI wrote in the form for reports, however odd or long it is", () => {
  const form = new URL(reportPage("flashcard", `50% & rising? #1 ${"🙂".repeat(5000)}`)), text = form.searchParams.get("text")!;
  expect(form.searchParams.get("title")).toBe("AI report: flashcard");
  expect(text.startsWith("50% & rising? #1 🙂")).toBe(true);
  // GitHub refuses an address of more than about 8,000 characters.
  expect(form.href.length).toBeLessThan(8000);
});
it("asks for an AI when none is ready", async () => {
  ways = [way("phone", false)];
  await expect(slate.build(topic)).rejects.toMatchObject({ kind: "auth" });
});
it("keeps what sort of failure stopped the preparing", async () => {
  ai.generate = async () => { throw new SlateError("Usage limit reached.", "limit"); };
  await slate.build(topic);
  await built("failed");
  expect((await slate.topic(topic)).build).toMatchObject({ error: "Usage limit reached.", kind: "limit" });
  expect(bugs).toEqual([]);
});
it("reports a bug that stopped the preparing, and doesn't show it to the student", async () => {
  const bug = new TypeError("x is undefined");
  ai.generate = async () => { throw bug; };
  await slate.build(topic);
  await built("failed");
  const { error, kind } = (await slate.topic(topic)).build;
  expect([error, kind]).toEqual(["Something went wrong while this topic was being prepared. The finished parts are saved.", undefined]);
  expect(bugs).toEqual([bug]);
});
it("won't delete a topic while anything is still being written for it", async () => {
  const generate = ai.generate.bind(ai);
  let answer = Promise.withResolvers<void>(), asked = 0;
  ai.generate = async (request) => { asked++; await answer.promise; return generate(request); };
  await slate.build(topic);
  await expect(slate.removeTopic(topic)).rejects.toMatchObject({ kind: "conflict" });
  answer.resolve();
  await built("done");

  answer = Promise.withResolvers(); asked = 0;
  const more = slate.writeMore(topic, { what: "questions", categoryId: "transport-layer", request: "harder ones" });
  await vi.waitFor(() => expect(asked).toBe(1));
  await expect(slate.removeTopic(topic)).rejects.toMatchObject({ kind: "conflict" });
  await expect(slate.build(topic)).rejects.toMatchObject({ kind: "conflict" });
  answer.resolve();
  await more;
  await slate.removeTopic(topic);
  expect(await slate.topics()).toEqual([]);
});
it("lists the ideas with too few variations, and writes more of just those", async () => {
  const generate = ai.generate.bind(ai);
  let short = true;
  ai.generate = async (request) => {
    const reply = await generate(request);
    if (short && request.schema === (QuestionsReply as unknown)) (reply as { ideas: { variants: unknown[] }[] }).ideas[0]!.variants.length = 1;
    return reply;
  };
  await slate.build(topic);
  await built("done");
  expect((await slate.topic(topic)).gaps).toEqual([{ categoryId: "transport-layer", idea: "why TCP" }]);

  short = false; ai.calls = [];
  expect(await slate.writeMore(topic, { what: "questions", categoryId: "transport-layer" })).toBe(1);
  const { prompt } = ai.calls[0]!;
  expect(prompt).toContain("- TCP: s");
  expect(prompt).not.toContain("- UDP: s");
  expect(prompt).toContain("More variations of exactly these ideas, keeping each idea's wording: why TCP");
  expect((await slate.topic(topic)).gaps).toEqual([]);
});

it("asks what material is for only when the AI is unsure, and only until the student has said it", async () => {
  expect(await slate.doubt(topic)).toBeNull();
  ai.doubt = { unsure: true, question: " Which module is this? ", guesses: ["Networks", " ", "Security", "Web", "Other"] };
  expect(await slate.doubt(topic)).toEqual({ question: "Which module is this?", guesses: ["Networks", "Security", "Web"] });
  expect(ai.asked(DoubtReply).at(-1)!.prompt).toContain('"Computer networks"');

  expect(await slate.changeTopic(topic, { purpose: "Networks, for the exam" })).toMatchObject({ name: "Computer networks", purpose: "Networks, for the exam" });
  ai.calls = [];
  expect(await slate.doubt(topic)).toBeNull();
  expect(ai.calls).toEqual([]);
  await slate.build(topic);
  await built("done");
  await slate.ask(topic, "Why?");
  for (const { material } of ai.calls) expect(material).toMatch(/^The student says what this material is for: "Networks, for the exam"[^]*<study_material>/);
  expect(await slate.changeTopic(topic, { purpose: "" })).not.toHaveProperty("purpose");
});
it("shows the AI only the beginning of long material when it wants to know what it is", async () => {
  await slate.addText(topic, `Start ${"x".repeat(50_000)}`);
  await slate.doubt(topic);
  const { material } = ai.calls[0]!;
  expect(material).toContain("TCP and UDP");
  expect(material).toContain("Start xxx");
  expect(material!.length).toBeLessThan(9000);
});
it("doesn't ask about material that is already prepared", async () => {
  await slate.build(topic);
  await built("done");
  ai.doubt = { unsure: true, question: "Which module is this?", guesses: [] };
  expect(await slate.doubt(topic)).toBeNull();
  await slate.addText(topic, "More");
  expect(await slate.doubt(topic)).toMatchObject({ question: "Which module is this?" });
});

it("writes new flashcards beside the ones that are there, and leaves out any that ask the same", async () => {
  await slate.build(topic);
  await built("done");
  const before = await slate.cards(topic), generate = ai.generate.bind(ai);
  expect(await slate.writeMore(topic, { what: "cards" })).toBe(0);
  ai.generate = async (request) => request.schema === (CardsReply as unknown) ? request.schema.parse({ cards: [{ concept: "TCP", front: " tcp? ", back: "again" }, { concept: "UDP", front: "Which port?", back: "Any" }, { concept: "UDP", front: "Which port?", back: "Any" }] }) : generate(request);
  expect(await slate.writeMore(topic, { what: "cards", categoryId: "transport-layer", request: "ports" })).toBe(1);
  expect(await slate.cards(topic)).toEqual([...before, expect.objectContaining({ conceptId: "udp", front: "Which port?" })]);
  expect((await slate.topic(topic)).made).toEqual({ questions: 4, cards: 3, notes: 1 });
  ai.generate = generate; ai.calls = [];
  await slate.writeMore(topic, { what: "cards", request: "ports" });
  expect(ai.calls[0]!.prompt).toMatch(/- TCP\?\n- UDP\?\n- Which port\?[^]*The student asked for this in particular: ports/);
});
it("writes new questions on every concept, a few at a time, when none is thin", async () => {
  ai.outlines = [{ categories: [{ name: "One", concepts: ["A", "B", "C"].map((name) => ({ name, summary: "s" })) }, { name: "Two", concepts: [{ name: "D", summary: "s" }] }] }];
  await slate.build(topic);
  await built("done");
  const asked = async (more: object) => { ai.calls = []; await slate.writeMore(topic, { what: "questions", ...more }); return ai.asked(QuestionsReply).map(({ prompt }) => [...prompt.matchAll(/^- (.): s$/gm)].map((m) => m[1]).join("")); };
  expect(await asked({})).toEqual(["AB", "C", "D"]);
  expect(await asked({ categoryId: "one" })).toEqual(["AB", "C"]);
  // The model picks the concepts that a request is about, so it has to see all of them.
  expect(await asked({ request: "harder ones" })).toEqual(["ABC", "D"]);
});
it("says why when there is nothing to write more of", async () => {
  await expect(slate.writeMore(topic, { what: "cards" })).rejects.toMatchObject({ kind: "conflict" });
  await slate.build(topic);
  await built("done");
  await expect(slate.writeMore(topic, { what: "cards", categoryId: "other" })).rejects.toMatchObject({ kind: "missing" });
  expect(ai.asked(OutlineReply)).toHaveLength(1);
});
it("lets Perry add flashcards as well as questions", async () => {
  await slate.build(topic);
  await built("done");
  const seen: string[] = [], status: string[] = [];
  for (const [command, reply] of [["MAKE_FLASHCARDS", "I've added 0 flashcards on Transport layer. They're in the Flashcards tab."], ["MAKE_QUESTIONS", "I've added 0 questions on Transport layer. They'll come up in your next session."]]) {
    ai.chat = `${command} | Transport layer | more on ports`;
    expect(await slate.ask(topic, "Make some", { onText: (text) => seen.push(text), onStatus: (text) => status.push(text) })).toBe(reply);
  }
  expect(seen).toEqual([]);
  expect(status).toHaveLength(2);
});

it("keeps topics in folders, and lets go of them when a folder is deleted", async () => {
  const year = await slate.createFolder("Year 2"), other = await slate.createFolder("Algorithms");
  expect(await slate.folders()).toEqual([other, year]);
  await expect(slate.createFolder("year 2")).rejects.toMatchObject({ kind: "invalid", message: "You already have a folder called year 2." });
  await expect(slate.renameFolder(other.id, "YEAR 2")).rejects.toMatchObject({ kind: "invalid" });
  expect(await slate.renameFolder(year.id, "YEAR 2")).toEqual({ id: year.id, name: "YEAR 2" });

  await slate.changeTopic(topic, { folder: year.id });
  await slate.changeTopic(topic, { name: "Networks" });
  expect(await slate.topics()).toMatchObject([{ name: "Networks", folder: year.id }]);
  await expect(slate.changeTopic(topic, { folder: "nowhere" })).rejects.toMatchObject({ kind: "missing" });
  await slate.removeFolder(year.id);
  expect(await slate.folders()).toEqual([other]);
  expect((await slate.topics())[0]).not.toHaveProperty("folder");
  await expect(slate.removeFolder(year.id)).rejects.toMatchObject({ kind: "missing" });
});
