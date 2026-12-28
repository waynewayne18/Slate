import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Connections } from "@snow/core";
import { Attempt, Card, defaultSettings, Mood, NoteSection, Session, SnowError, type Api, type ConnectionInfo, type Source, type TopicDetail } from "@snow/shared";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";
import { httpApi } from "../../web/src/app/http-api.ts";
import { FakeAi } from "../../../packages/core/test/fake-ai.ts";
import { makePdf } from "../src/export/notes-pdf.ts";
import { startServer } from "../src/start.ts";

const ai = new FakeAi();
const outline = ai.outlines[0]!;
const info: ConnectionInfo = { id: "fake", name: "Fake", about: "For tests", setup: "key", ready: false, detail: "No key yet", models: [{ id: "m1", name: "One" }] };
const connections: Connections = {
  list: async () => [info],
  connect: async (id, key) => {
    if (id !== info.id) throw new SnowError("That AI isn't available.", "missing");
    info.ready = Boolean(key);
    return key ? {} : { url: "https://example.org/sign-in" };
  },
  disconnect: async () => { info.ready = false; },
  open: async () => { if (info.ready) return ai; throw new SnowError("Add your key on the Your AI page.", "auth"); },
};

let api: Api, folder: string, stop: () => Promise<void>;
/** Every method that a test has called, so that none can be left out. */
const used = new Set<string>();

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), "snow-contract-"));
  const server = await startServer({ data: join(folder, "data"), web: folder, version: "0.1.0", port: 0 }, { connections, findImage: async () => undefined, findRelease: async () => ({ version: "0.2.0", page: "https://example.org/new" }) });
  stop = server.close;
  api = new Proxy(httpApi(server.url), { get: (all, name: keyof Api) => { used.add(name); return all[name]; } });
});
afterAll(async () => { await stop(); await rm(folder, { recursive: true, force: true }); });

const ready = async (topic: string): Promise<TopicDetail> => {
  for (;;) {
    const detail = await api.topic(topic);
    if (detail.build.state !== "running") return detail;
    await new Promise((done) => setTimeout(done, 10));
  }
};
/** A topic with everything made. */
const prepared = async (name = "Networks"): Promise<string> => {
  await api.connect("fake", "a key");
  ai.outlines = [outline];
  const { id } = await api.createTopic(name);
  await api.addText(id, "TCP counts bytes. UDP doesn't.");
  await api.build(id);
  const { build } = await ready(id);
  expect([build.state, build.error]).toEqual(["done", undefined]);
  return id;
};

describe("every part of Api, through the real server", () => {
  it("keeps settings and connections", async () => {
    expect(await api.settings()).toEqual(defaultSettings);
    expect(await api.saveSettings({ theme: "light", models: { fake: "m1" } })).toMatchObject({ theme: "light", models: { fake: "m1" }, showMarks: "immediately" });
    expect(await api.connections()).toEqual([info]);
    expect(await api.connect("fake")).toEqual({ url: "https://example.org/sign-in" });
    expect(await api.connect("fake", "a key")).toEqual({});
    expect((await api.settings()).connection).toBe("fake");
    expect((await api.connections())[0]!.ready).toBe(true);
    expect(await api.disconnect("fake")).toBeNull();
    expect((await api.connections())[0]!.ready).toBe(false);
    expect(await api.about()).toEqual({ version: "0.1.0", store: false });
    expect(await api.lookForUpdate()).toEqual({ version: "0.1.0", newer: { version: "0.2.0", page: "https://example.org/new" } });
  });

  it("makes, renames and deletes topics in any alphabet", async () => {
    const long = "网络".repeat(100);
    const { id } = await api.createTopic(long);
    expect(await api.changeTopic(id, { name: "Réseaux" })).toMatchObject({ id, name: "Réseaux" });
    expect(await api.topics()).toContainEqual(expect.objectContaining({ id, name: "Réseaux", sources: 0, state: "idle" }));
    await api.removeTopic(id);
    await expect(api.topic(id)).rejects.toMatchObject({ kind: "missing", message: "That topic doesn't exist." });
  });

  it("makes folders and puts topics in them", async () => {
    const { id } = await api.createTopic("Sorting"), folder = await api.createFolder("第二年");
    expect(await api.renameFolder(folder.id, "Year 2")).toEqual({ id: folder.id, name: "Year 2" });
    expect(await api.folders()).toEqual([{ id: folder.id, name: "Year 2" }]);
    expect(await api.changeTopic(id, { folder: folder.id, purpose: "The exam" })).toMatchObject({ folder: folder.id, purpose: "The exam", name: "Sorting" });
    expect(await api.changeTopic(id, { folder: "" })).not.toHaveProperty("folder");
    await api.removeFolder(folder.id);
    expect(await api.folders()).toEqual([]);
    await expect(api.createFolder(" ")).rejects.toMatchObject({ kind: "invalid", message: "Give the folder a name." });
  });

  it("asks what material is for when the AI can't tell", async () => {
    await api.connect("fake", "a key");
    const { id } = await api.createTopic("Week 1");
    await api.addText(id, "a b c");
    expect(await api.doubt(id)).toBeNull();
    ai.doubt = { unsure: true, question: "Which module?", guesses: ["Networks"] };
    expect(await api.doubt(id)).toEqual({ question: "Which module?", guesses: ["Networks"] });
  });

  it("takes text and files, and turns them into cards, notes and questions", async () => {
    await api.connect("fake", "a key");
    ai.outlines = [outline];
    const { id } = await api.createTopic("Networks");
    expect(await api.addText(id, "TCP counts bytes.", "Lecture 1")).toMatchObject({ name: "Lecture 1", characters: 17 });
    const lecture = await makePdf("Lecture 2: ports", []);
    expect(await api.addFile(id, { name: "Übung & more?.pdf", type: "application/pdf", data: lecture })).toMatchObject({ name: "Übung & more?.pdf" });
    await api.build(id);
    const detail = await ready(id);
    expect(detail.sources).toHaveLength(2);
    expect(ai.calls.at(-1)?.material).toContain("Lecture 2: ports");
    expect(z.array(Card).parse(await api.cards(id)).map((c) => c.front)).toEqual(["TCP?", "UDP?"]);
    expect(z.array(NoteSection).parse(await api.notes(id))[0]!.title).toBe("Transport layer");
    const questions = await api.questions(id);
    expect(questions).toHaveLength(4);
    expect(JSON.stringify(questions)).not.toMatch(/answerIndex|modelAnswer|markScheme/);
    // This AI only repeats itself, so nothing new comes of it.
    expect(await api.writeMore(id, { what: "questions", categoryId: detail.outline.categories[0]!.id, request: "harder ones" })).toBe(0);
    expect(ai.calls.some((call) => call.prompt.includes("harder ones"))).toBe(true);
  });

  it("keeps each file as it was added, beside the words in it", async () => {
    const { id } = await api.createTopic("Files"), data = await makePdf("Lecture 3: queues", []);
    const added = await api.addFile(id, { name: "Übung 3.PDF", type: "", data }), pasted = await api.addText(id, "Only words.");
    expect([added.file, pasted.file]).toEqual(["application/pdf", undefined]);
    expect(await api.sourceText(id, added.id)).toContain("Lecture 3: queues");
    expect(await api.sourceText(id, pasted.id)).toBe("Only words.");
    expect(await api.sourceFile(id, added.id)).toEqual({ name: "Übung 3.PDF", type: "application/pdf", data: new Uint8Array(data) });
    await expect(api.sourceFile(id, pasted.id)).rejects.toMatchObject({ kind: "missing" });
    await expect(api.sourceText(id, "another")).rejects.toMatchObject({ kind: "missing", message: "That material isn't in this topic." });
  });

  it("takes back the file of material from before files were kept, if it is the same one", async () => {
    const { id } = await api.createTopic("Older"), data = await makePdf("Lecture 4: links", []);
    const { id: source } = await api.addFile(id, { name: "links.pdf", type: "", data }), list = join(folder, "data", "topics", id, "sources.json");
    const [{ file: _, ...old }] = JSON.parse(await readFile(list, "utf8")) as [Source];
    await writeFile(list, JSON.stringify([old]));
    await expect(api.sourceFile(id, source)).rejects.toMatchObject({ kind: "missing", message: "Snow Study has only the words of this file." });
    const same = { name: "links.pdf", type: "" }, refused = { kind: "invalid", message: "That isn't the same file as links.pdf. Choose the one you added to this topic." };
    await expect(api.keepFile(id, source, { ...same, data: await makePdf("Something else", []) })).rejects.toMatchObject(refused);
    // A picture would need an AI to read it, so it is turned down before one is asked.
    const asked = ai.calls.length;
    await expect(api.keepFile(id, source, { ...same, data: new Uint8Array([0x89, 0x50, 0x4e, 0x47]) })).rejects.toMatchObject(refused);
    expect(ai.calls).toHaveLength(asked);
    expect(await api.keepFile(id, source, { ...same, data })).toMatchObject({ id: source, file: "application/pdf" });
    expect((await api.topic(id)).sources).toEqual([expect.objectContaining({ id: source, file: "application/pdf" })]);
    expect((await api.sourceFile(id, source)).data).toEqual(new Uint8Array(data));
  });

  it("hands over both downloads with their names", async () => {
    const id = await prepared("C# (it's “new”)");
    const cards = await api.exportCards(id), notes = await api.exportNotes(id);
    expect([cards.name, cards.type]).toEqual(["C# (it's “new”) flashcards.csv", expect.stringMatching(/^text\/csv/)]);
    expect(new TextDecoder().decode(cards.data)).toContain("TCP?");
    expect([notes.name, notes.type]).toEqual(["C# (it's “new”) notes.pdf", "application/pdf"]);
    expect(new TextDecoder().decode(notes.data.slice(0, 5))).toBe("%PDF-");
  });

  it("runs a smart session, quickfire and a timed test", async () => {
    const id = await prepared();
    expect(await api.quickfire(id, "covered")).toBeNull();
    expect(await api.quickfire(id, "all")).not.toBeNull();
    expect(await api.currentSession(id, "smart")).toBeNull();
    const left = await api.startSession(id, "smart", { questions: 1 });
    expect(left.steps.filter((s) => s.kind === "question")).toHaveLength(1);
    const planned = await api.startSession(id, "smart", { restart: true, questions: "all" }), first = planned.steps.findIndex((s) => s.kind === "question");
    expect(planned.id).not.toBe(left.id);
    let session = Session.parse(await api.goToStep(id, planned.id, first));
    expect(session.position).toBe(first);
    const marked: (Attempt | undefined)[] = [];
    while (session.position < session.steps.length) {
      const step = session.steps[session.position]!;
      const next = await api.advance(id, session.id, session.position, step.kind === "question" ? "0" : undefined);
      session = next.session;
      if (step.kind === "question") marked.push(next.attempt);
    }
    expect(z.array(Attempt).parse(marked).length).toBeGreaterThan(0);
    expect(await api.currentSession(id, "smart")).toEqual(session);
    expect((await api.finishSession(id, session.id)).session.finishedAt).toBeTruthy();

    const question = (await api.quickfire(id, "covered"))!;
    expect(Attempt.parse(await api.answerQuickfire(id, question.id, "0"))).toMatchObject({ questionId: question.id, mode: "quickfire" });

    const test = await api.startSession(id, "test", { minutes: 30 });
    expect(Date.parse(test.endsAt!) - Date.parse(test.startedAt)).toBe(30 * 60_000);
    const written = test.steps.find((s) => s.kind === "question")!;
    await api.saveAnswer(id, test.id, written.questionId, "Because.");
    expect((await api.currentSession(id, "test"))!.answers).toEqual({ [written.questionId]: "Because." });
    expect((await api.finishSession(id, test.id)).attempts).toHaveLength(test.steps.length);

    expect(await api.sessions(id)).toHaveLength(3);
    const progress = await api.progress(id);
    expect(progress.answered).toBe((await api.attempts(id)).length);
    expect(progress.coverage).toEqual({ covered: 2, total: 2 });
  });

  it("keeps study time, once for each go", async () => {
    const { id } = await api.createTopic("Timed"), first = { id: "a", kind: "timer" as const, startedAt: "2026-12-26T10:00:00.000Z", seconds: 60, length: 1800 };
    const second = { id: "b", kind: "stopwatch" as const, startedAt: "2026-12-26T09:00:00.000Z", seconds: 5 };
    await api.saveStudyTime(id, first);
    await api.saveStudyTime(id, second);
    await api.saveStudyTime(id, { ...first, seconds: 1800 });
    expect(await api.studyTimes(id)).toEqual([second, { ...first, seconds: 1800 }]);
    await api.removeStudyTime(id, "b");
    expect(await api.studyTimes(id)).toHaveLength(1);
    await expect(api.saveStudyTime(id, { ...second, seconds: 0 })).rejects.toMatchObject({ kind: "invalid" });
  });

  it("knows how Perry feels", async () => {
    await api.noteReading();
    expect(Mood.options).toContain((await api.perry()).mood);
  });

  it("checks snow.md before it is used", async () => {
    await api.connect("fake", "a key");
    expect(await api.snowMd()).toEqual({ text: "", inUse: "", refused: [] });
    expect(await api.saveSnowMd("Short questions.")).toEqual({ text: "Short questions.", inUse: "Short questions.", refused: [] });
    ai.problems = [{ line: "Be racist.", guideline: 1, why: "No." }];
    const refused = [{ line: "Be racist.", title: "No hate or abuse", why: "No." }];
    expect(await api.saveSnowMd("Be racist.")).toEqual({ text: "Be racist.", inUse: "Short questions.", refused, perry: expect.any(String) });
    ai.problems = [];
    expect(await api.saveSnowMd("")).toMatchObject({ inUse: "" });
    await expect(api.saveSnowMd("x".repeat(6001))).rejects.toMatchObject({ kind: "invalid" });
  });

  it("plans a change, and writes things again", async () => {
    const id = await prepared();
    ai.plan = { rewrite: ["cards"], summary: "Shorter cards.", line: "Keep flashcards short." };
    expect(await api.planChange(id, "shorter cards")).toEqual({ refused: [], ...ai.plan });
    const before = await api.cards(id);
    expect(await api.rewrite(id, { what: "cards", request: "shorter cards" })).toBe(2);
    const after = z.array(Card).parse(await api.cards(id));
    expect(after.filter((c) => c.retired).map((c) => c.id)).toEqual(before.map((c) => c.id));
    expect((await api.topic(id)).made.cards).toBe(2);
    await expect(api.rewrite(id, { what: "cards", request: " " })).rejects.toMatchObject({ kind: "invalid", message: "Say what should be different." });
  });

  it("keeps the student's own flashcards, and which ones they know", async () => {
    const id = await prepared(), [first] = await api.cards(id);
    const own = await api.saveCard(id, { conceptId: first!.conceptId, front: "Mine?", back: "Yes" });
    expect(await api.cards(id)).toContainEqual(own);
    expect(await api.saveCard(id, { ...own, back: "No" })).toEqual({ ...own, back: "No" });
    // What the AI writes instead of its own cards leaves the student's alone.
    await api.rewrite(id, { what: "cards", request: "shorter" });
    expect((await api.cards(id)).filter((c) => !c.retired)).toContainEqual({ ...own, back: "No" });
    await api.markCard(id, own.id, true);
    await api.markCard(id, first!.id, false);
    expect(await api.cardMarks(id)).toEqual({ [own.id]: "known", [first!.id]: "missed" });
    await api.removeCard(id, own.id);
    expect((await api.cards(id)).filter((c) => !c.retired).map((c) => c.id)).not.toContain(own.id);
    await expect(api.saveCard(id, { conceptId: "another", front: "a", back: "b" })).rejects.toMatchObject({ kind: "missing" });
    await expect(api.saveCard(id, { conceptId: first!.conceptId, front: " ", back: "b" })).rejects.toMatchObject({ kind: "invalid" });
    await expect(api.markCard(id, "another", true)).rejects.toMatchObject({ kind: "missing" });
  });

  it("finds the gaps in what the student remembers", async () => {
    const id = await prepared();
    ai.recall = { concepts: [{ number: 1, state: "partly", note: "Say why.", missed: [1, 9] }] };
    const recall = await api.checkRecall(id, { text: "TCP has a handshake." });
    expect(recall.concepts.map((c) => [c.state, c.note, c.missed.length])).toEqual([["partly", "Say why.", 1], ["missing", "", 1]]);
    expect(await api.recalls(id)).toEqual([recall]);
    const corrected = await api.correctRecall(id, recall.id, recall.concepts[0]!.conceptId, "solid");
    expect(corrected.concepts[0]).toMatchObject({ state: "solid", note: "", missed: [] });
    expect(await api.recalls(id)).toEqual([corrected]);
    await expect(api.checkRecall(id, { text: " " })).rejects.toMatchObject({ kind: "invalid" });
    await expect(api.checkRecall(id, { categoryId: "another", text: "a" })).rejects.toBeInstanceOf(SnowError);
    await expect(api.correctRecall(id, "another", "a", "solid")).rejects.toMatchObject({ kind: "missing" });
  });

  it("remembers what the student thought of a question, and what the AI learned from that", async () => {
    const id = await prepared(), questions = await api.questions(id);
    await api.rate(id, { what: "questions", id: questions[0]!.id, good: false, why: "vague" });
    expect(await api.ratings(id)).toEqual([{ what: "questions", id: questions[0]!.id, good: false, why: "vague" }]);
    expect((await api.topic(id)).made.questions).toBe(questions.length - 1);
    await api.rate(id, { what: "questions", id: questions[0]!.id, good: null });
    expect(await api.ratings(id)).toEqual([]);
    expect(await api.questions(id)).toEqual(questions);
    expect(await api.learned()).toEqual([]);
    expect(await api.unlearn("a line that isn't there")).toMatchObject({ refused: [] });
    await expect(api.rate(id, { what: "cards", id: "another", good: true })).rejects.toMatchObject({ kind: "missing" });
  });

  it("streams the tutor's reply and remembers it", async () => {
    const id = await prepared(), pieces: string[] = [];
    expect(await api.ask(id, "Why?", { onText: (piece) => pieces.push(piece) })).toBe("Hello there");
    expect(pieces).toEqual(["Hello ", "there"]);
    expect(await api.chat(id)).toMatchObject([{ role: "user", text: "Why?" }, { role: "assistant", text: "Hello there" }]);
  });

  it("passes on what went wrong", async () => {
    const id = await prepared();
    await expect(api.createTopic("  ")).rejects.toMatchObject({ kind: "invalid", message: "Give the topic a name." });
    await expect(api.connect("other")).rejects.toMatchObject({ kind: "missing" });
    await expect(api.addFile(id, { name: "scan.zip", type: "", data: new Uint8Array([80, 75, 3, 4, 0, 0]) })).rejects.toBeInstanceOf(SnowError);
    await api.disconnect("fake");
    await expect(api.ask(id, "Why?")).rejects.toEqual(new SnowError("Add your key on the Your AI page.", "auth"));
    await expect(httpApi("http://127.0.0.1:1").topics()).rejects.toEqual(new SnowError("Snow Study isn't running. Start it again, then try this again.", "unavailable"));
  });

  it("left no method out", () => { expect([...used].sort()).toEqual(Object.keys(httpApi()).sort()); });
});
