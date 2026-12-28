import { beforeEach, describe, expect, it } from "vitest";
import { ContentBuilder, MemoryFiles, Moods, SettingsStore, StudyService, Temper, TopicStore, Tutor } from "@snow/core";
import { seeded } from "@snow/engine";
import type { Session } from "@snow/shared";
import { cardsToCsv } from "../src/content/cards-csv.ts";
import { Forecast } from "../src/content/forecast.ts";
import { toNotes } from "../src/content/normalise.ts";
import { CardsReply, LessonsReply, NotesReply, OutlineReply, QuestionsReply } from "../src/content/schemas.ts";
import { uniqueId } from "../src/names.ts";
import { FakeAi } from "./fake-ai.ts";

let ai: FakeAi, files: MemoryFiles, store: TopicStore, builder: ContentBuilder, study: StudyService, clock: number;
const T = "computer-networks";
beforeEach(async () => {
  ai = new FakeAi(); files = new MemoryFiles(); store = new TopicStore(files); clock = Date.parse("2026-01-01T09:00:00Z");
  const getProvider = async () => ai, random = seeded(1);
  builder = new ContentBuilder({ store, getProvider, findImage: async () => undefined, random, now: () => clock });
  study = new StudyService(store, getProvider, random, () => clock);
  await store.createTopic("Computer networks");
  await store.addSource(T, "Notes", "TCP and UDP");
});

describe("building a topic", () => {
  it("files questions under topic, category and concept, and drops broken ones", async () => {
    await builder.start(T);
    expect(await files.list(`questions/${T}/transport-layer`)).toEqual(["tcp.json", "udp.json"]);
    const questions = await store.questions(T);
    expect(questions).toHaveLength(4);
    for (const q of questions) if (q.type === "mcq") expect(q.options[q.answerIndex]).toBe("right");
    expect(await builder.status(T)).toMatchObject({ state: "done", done: 4, total: 4 });
  });
  it("keeps researched links and drops invented ones", async () => {
    await builder.start(T);
    const [section] = await store.notes(T);
    expect(section!.blocks.flatMap((b) => (b.kind === "added" ? [b.sourceUrl] : []))).toEqual(["https://example.org/real", undefined]);
  });
  it.each([
    ["Sets: https://en.wikipedia.org/wiki/Set_(mathematics).", "https://en.wikipedia.org/wiki/Set_(mathematics)"],
    ["- [Sets](https://en.wikipedia.org/wiki/Set_(mathematics)), a page", "https://en.wikipedia.org/wiki/Set_(mathematics)"],
    ["A fact (see https://en.wikipedia.org/wiki/Paging)", "https://en.wikipedia.org/wiki/Paging"],
    ["It is at 'https://en.wikipedia.org/wiki/Dijkstra's_algorithm'", "https://en.wikipedia.org/wiki/Dijkstra's_algorithm"],
    ["<https://a.example/?q=[1]&x=2>; more", "https://a.example/?q=[1]&x=2"],
    ["**https://a.example/bold**", "https://a.example/bold"],
  ])("knows the link in %j again", (findings, link) => {
    const category = { id: "c", name: "C", concepts: [] }, reply = (sourceUrl: string) => ({ blocks: [], related: [{ text: "x", sourceTitle: "T", sourceUrl }] });
    expect(toNotes(category, reply(link), findings).related).toEqual([{ text: "x", sourceTitle: "T", sourceUrl: link }]);
    expect(toNotes(category, reply(link.slice(0, -1)), findings).related).toEqual([{ text: "x" }]);
  });
  it("makes the best of notes that came back untidy", () => {
    const category = { id: "c", name: "C", concepts: [{ id: "paging", name: "Paging", summary: "" }] }, block = { text: "", items: [], rows: [], alt: "", sourceTitle: "", sourceUrl: "" };
    const { blocks } = toNotes(category, { related: [], blocks: [
      { ...block, kind: "heading", text: "Paging" }, { ...block, kind: "key", text: " " }, { ...block, kind: "steps", items: ["Look it up", " "] },
      { ...block, kind: "table", rows: [["Page", "Frame"], ["1"]] }, { ...block, kind: "table", rows: [["Only", "one row"]] },
      { ...block, kind: "figure", text: "no drawing", alt: "x" }, { ...block, kind: "figure", text: "Here: <svg></svg>", alt: "A page table" },
    ] }, "");
    expect(blocks).toEqual([
      { kind: "heading", text: "Paging", conceptId: "paging" }, { kind: "steps", items: ["Look it up"] },
      { kind: "table", rows: [["Page", "Frame"], ["1", ""]] }, { kind: "bullets", items: ["Only", "one row"] },
      { kind: "figure", svg: '<svg xmlns="http://www.w3.org/2000/svg"></svg>', alt: "A page table" },
    ]);
  });
  it("carries on from where it stopped", async () => {
    ai.failOn = CardsReply;
    await expect(builder.start(T)).rejects.toThrow("stopped");
    expect(await builder.status(T)).toMatchObject({ state: "failed", error: expect.stringContaining("Something went wrong") });
    ai.failOn = undefined; ai.calls = [];
    await builder.start(T);
    expect([...ai.asked(OutlineReply), ...ai.asked(QuestionsReply)]).toEqual([]);
    expect(await store.cards(T)).toHaveLength(2);
    expect((await builder.status(T)).state).toBe("done");
  });
  it("doesn't take a build for a stopped one when its file is slow to read", async () => {
    const read = files.read.bind(files), path = `topics/${T}/build.json`;
    const building = builder.start(T);
    while (!(await read(path))?.includes("running")) await Promise.resolve();
    files.read = async (wanted) => { const text = await read(wanted); if (wanted === path) await building; return text; };
    expect((await builder.status(T)).state).toBe("running");
    await building;
    expect((await builder.status(T)).state).toBe("done");
  });
  it("is free for more work as soon as it says that it's ready", async () => {
    const building = builder.start(T);
    while ((await builder.status(T)).state === "running") await Promise.resolve();
    expect([(await builder.status(T)).state, builder.busy(T)]).toEqual(["done", false]);
    await building;
  });
  it("adds only what is new when more material arrives", async () => {
    await builder.start(T);
    const before = (await store.questions(T)).map((q) => q.id);
    ai.outlines = [{ categories: [{ name: "transport  Layer", concepts: [{ name: "tcp", summary: "s" }, { name: "QUIC", summary: "s" }] }] }];
    await store.addSource(T, "More", "QUIC");
    await builder.start(T);
    const after = await store.questions(T);
    expect(after).toHaveLength(6);
    expect(after.map((q) => q.id)).toEqual(expect.arrayContaining(before));
    expect((await store.cards(T)).map((c) => c.front)).toEqual(["TCP?", "UDP?", "QUIC?"]);
  });
  describe("a large one", () => {
    beforeEach(() => { ai.outlines = [{ categories: ["Big", "Small"].map((name, i) => ({ name, concepts: [..."ABCDEFG"].slice(i * 5, 5 + i * 5).map((c) => ({ name: c, summary: "s" })) })) }]; });

    it("asks for a few concepts at a time, and says which ones to leave to the others", async () => {
      await builder.start(T);
      const asked = ai.asked(QuestionsReply).map(({ prompt }) => prompt);
      expect(asked.map((prompt) => [...prompt.matchAll(/^- (.): s$/gm)].map((m) => m[1]).join(""))).toEqual(["ABCDE", "FG"]);
      expect(asked[0]).toContain("pick the 3 ideas");
      expect(asked[1]).toContain("leave what belongs to them out: A; B; C; D; E.");
      expect(await store.questions(T)).toHaveLength(14);
      expect(await builder.status(T)).toMatchObject({ done: 7, total: 7 });
    });
    it("looks things up once for all of its sections, and again only for new ones", async () => {
      const searches = () => ai.calls.filter((call) => "web" in call && call.web).map(({ prompt }) => [...prompt.matchAll(/^Section "(.+)":$/gm)].map((m) => m[1]));
      await builder.start(T);
      expect(searches()).toEqual([["Big", "Small"]]);
      expect(ai.asked(NotesReply)).toHaveLength(2);
      for (const { prompt } of ai.asked(NotesReply)) expect(prompt).toContain("https://example.org/real");
      ai.outlines = [{ categories: [{ name: "Later", concepts: [{ name: "Z", summary: "s" }] }] }];
      await store.addSource(T, "More", "Z");
      await builder.start(T);
      expect(searches()).toEqual([["Big", "Small"], ["Later"]]);
    });
    it("begins with a few questions, and has everything to read before the rest of them", async () => {
      ai.atOnce = 1;
      await builder.start(T);
      const names = new Map<unknown, string>([[OutlineReply, "outline"], [QuestionsReply, "questions"], [CardsReply, "cards"], [NotesReply, "notes"]]);
      expect(ai.calls.flatMap(({ schema }) => names.get(schema) ?? [])).toEqual(["outline", "questions", "cards", "notes", "cards", "notes", "questions"]);
    });
    it("works on as much at once as the AI can take, and says when it should be ready", async () => {
      let working = 0, most = 0;
      const real = ai.generate.bind(ai), seen: number[] = [];
      ai.atOnce = 5;
      ai.generate = async (request) => {
        most = Math.max(most, ++working);
        await new Promise((done) => setTimeout(done));
        const { secondsLeft } = await builder.status(T);
        if (secondsLeft !== undefined) seen.push(secondsLeft);
        working--;
        return real(request);
      };
      await builder.start(T);
      expect(most).toBe(5);
      expect(seen.length).toBeGreaterThan(0);
      expect(seen.every((left) => left > 0)).toBe(true);
      expect(await builder.status(T)).not.toHaveProperty("secondsLeft");
    });
  });
  it("keeps concepts apart whatever alphabet or symbols they use", async () => {
    const names = ["C", "C++", "C#", "∀", "∃", "微积分", "Élan vital", "CON"];
    ai.outlines = [{ categories: [{ name: "Everything", concepts: names.map((name) => ({ name, summary: "s" })) }] }];
    await builder.start(T);
    const { categories } = await store.outline(T);
    expect(categories[0]!.concepts.map((c) => c.name)).toEqual(names);
    expect(new Set(categories[0]!.concepts.map((c) => c.id)).size).toBe(names.length);
    for (const c of categories[0]!.concepts) expect((await store.questions(T)).filter((q) => q.conceptId === c.id)).toHaveLength(2);
    expect(uniqueId("CON", new Set())).toBe("con-2");
  });
});

describe("the forecast", () => {
  const minute = 60_000;
  it("shares the work out as the pool does", () => {
    expect(new Forecast([60, 60, 60, 60, 60], 2, () => 0).readyAt()).toBe(3 * minute);
    expect(new Forecast([30, 120, 60], 3, () => 0).readyAt()).toBe(2 * minute);
    expect(new Forecast([], 3, () => 0).readyAt()).toBe(0);
  });
  it("counts what is already under way", () => {
    let now = 0;
    const forecast = new Forecast([60, 60, 60], 2, () => now);
    forecast.start(); forecast.start();
    now = 40_000;
    expect(forecast.readyAt()).toBe(2 * minute);
  });
  it("learns from how long the parts take", () => {
    let now = 0;
    const forecast = new Forecast(Array<number>(10).fill(60), 1, () => now);
    for (let i = 0; i < 5; i++) { const job = forecast.start(); now += 2 * minute; forecast.finish(job); }
    // Five more at their usual length would take 5 minutes, and at the length seen so far 10.
    expect((forecast.readyAt() - now) / minute).toBeCloseTo(5 * 11 / 6);
  });
  it("never names a time that has passed", () => {
    let now = 0;
    const forecast = new Forecast([60], 1, () => now);
    forecast.start();
    now = 5 * minute;
    expect(forecast.readyAt()).toBe(now);
  });
});

describe("keeping it", () => {
  it("loses nothing when two things are saved at the same moment", async () => {
    // A disk takes a moment too.
    const write = files.write.bind(files), settings = new SettingsStore(files);
    files.write = async (path, text) => { await new Promise((done) => setTimeout(done)); await write(path, text); };
    await Promise.all([store.addSource(T, "A", "a"), store.addSource(T, "B", "b"), settings.update({ theme: "light" }), settings.update({ sidebarLocked: true })]);
    expect((await store.sources(T)).map((s) => s.name)).toEqual(expect.arrayContaining(["Notes", "A", "B"]));
    expect(await settings.get()).toMatchObject({ theme: "light", sidebarLocked: true });
    const [one, two] = await Promise.all([store.createTopic("Same name"), store.createTopic("Same name")]);
    expect(one.id).not.toBe(two.id);
  });
  it("leaves out a line that was cut short, and keeps the ones around it", async () => {
    const say = (text: string) => store.addChat(T, { role: "user", text, at: "" });
    await say("one");
    await files.append(`topics/${T}/chat.jsonl`, '{"role":"user","te');
    await say("two");
    expect((await store.chat(T)).map((message) => message.text)).toEqual(["one", "two"]);
  });
});

const play = async (session: Session, markNow: boolean): Promise<Session> => {
  while (session.position < session.steps.length) session = (await study.advance(T, session.id, session.position, "0", markNow)).session;
  return session;
};

describe("a smart session", () => {
  beforeEach(() => builder.start(T));

  it("resumes on the exact step, and refuses the same step twice", async () => {
    const session = await study.start(T, "smart");
    const step = await study.advance(T, session.id, 0, "0");
    expect(await study.start(T, "smart")).toMatchObject({ id: session.id, position: 1 });
    await expect(study.advance(T, session.id, 0, "0")).rejects.toThrow("already done");
    await play(step.session, true);
    await study.finish(T, session.id);
    expect(await study.current(T, "smart")).toBeUndefined();
    await expect(study.advance(T, session.id, 0)).rejects.toThrow("finished");
  });
  it("opens with cards written for its own questions, and writes each of them once", async () => {
    const { id, steps } = await study.start(T, "smart", { questions: "all" }), cards = new Map((await store.cards(T)).map((c) => [c.id, c]));
    expect(steps.flatMap((s) => (s.kind === "card" ? [cards.get(s.cardId)!.front] : [])).toSorted()).toEqual(["About why TCP", "About why UDP"]);
    const [request] = ai.asked(LessonsReply);
    expect(request!.prompt).toContain("Question: TCP two\nFull marks: says why. Because");
    expect(request!.prompt).toContain("Full marks: right. right");
    await study.start(T, "smart", { restart: true });
    expect(ai.asked(LessonsReply)).toHaveLength(1);
    expect(id).not.toBe((await study.current(T, "smart"))!.id);
  });
  it("uses the other cards when no new ones can be written", async () => {
    ai.failOn = LessonsReply;
    const { steps } = await study.start(T, "smart", { questions: "all" }), cards = new Map((await store.cards(T)).map((c) => [c.id, c]));
    expect(steps.flatMap((s) => (s.kind === "card" ? [cards.get(s.cardId)!.front] : [])).toSorted()).toEqual(["TCP?", "UDP?"]);
  });
  it("goes to any step, comes back to what was skipped, and won't take a second answer to a marked question", async () => {
    const { id, steps } = await study.start(T, "smart", { questions: "all" }), questions = steps.flatMap((s, i) => (s.kind === "question" ? [i] : [])), last = questions.at(-1)!;
    expect((await study.goTo(T, id, last)).position).toBe(last);
    const { session, attempt } = await study.advance(T, id, last, "0");
    expect(attempt).toBeDefined();
    expect(session.position).toBe(0);
    await expect(study.goTo(T, id, last)).rejects.toThrow("already marked");
    await expect(study.goTo(T, id, steps.length)).rejects.toThrow("isn't in this session");
    const end = await play(session, true);
    expect(Object.keys(end.answers)).toHaveLength(questions.length);
  });
  it("lets an answer be changed while it has no mark", async () => {
    const { id, steps } = await study.start(T, "smart"), first = steps.findIndex((s) => s.kind === "question"), step = steps[first]!;
    await study.goTo(T, id, first);
    await study.advance(T, id, first, "0", false);
    await study.goTo(T, id, first);
    const { session } = await study.advance(T, id, first, "1", false);
    expect(step.kind === "question" && session.answers[step.questionId]).toBe("1");
  });
  it("starts again with as many questions as asked for, and keeps the marks it had", async () => {
    const old = await study.start(T, "smart", { questions: 2 }), first = old.steps.findIndex((s) => s.kind === "question");
    await study.goTo(T, old.id, first);
    await study.advance(T, old.id, first, "0");
    const next = await study.start(T, "smart", { restart: true, questions: 3 });
    expect(next.steps.filter((s) => s.kind === "question")).toHaveLength(3);
    expect(await study.current(T, "smart")).toMatchObject({ id: next.id, position: 0, answers: {} });
    const left = (await store.sessions(T)).find((s) => s.id === old.id)!;
    expect([left.finishedAt !== undefined, left.steps.length, left.attemptIds.length, (await store.attempts(T)).length]).toEqual([true, 1, 1, 1]);
  });
  it("can hold every mark back until the end", async () => {
    const session = await play(await study.start(T, "smart"), false);
    expect(await store.attempts(T)).toEqual([]);
    const result = await study.finish(T, session.id);
    expect(result.attempts).toHaveLength(Object.keys(session.answers).length);
    expect(result.session.finishedAt).toBeTruthy();
  });
  it("opens quickfire for what it covered", async () => {
    expect(await study.quickfire(T, "covered")).toBeUndefined();
    expect(await study.quickfire(T, "all")).toBeDefined();
    await play(await study.start(T, "smart"), false);
    expect(await study.quickfire(T, "covered")).toBeDefined();
    expect((await study.progress(T)).coverage).toEqual({ covered: 2, total: 2 });
  });
  it("keeps the marks it has when marking fails, and does the rest next time", async () => {
    const session = await play(await study.start(T, "smart"), false);
    let calls = 0;
    const real = ai.generate.bind(ai);
    ai.generate = async (request) => { if (++calls === 1) throw new Error("offline"); return real(request); };
    await expect(study.finish(T, session.id)).rejects.toThrow("offline");
    const kept = (await store.attempts(T)).length;
    const { attempts } = await study.finish(T, session.id);
    expect(attempts).toHaveLength(Object.keys(session.answers).length);
    expect(await store.attempts(T)).toHaveLength(attempts.length);
    expect(kept).toBeLessThan(attempts.length);
  });
});

describe("a test", () => {
  beforeEach(() => builder.start(T));
  const idsOf = (session: Session) => session.steps.flatMap((s) => (s.kind === "question" ? [s.questionId] : []));

  it("has no time limit unless one is chosen", async () => expect((await study.start(T, "test")).endsAt).toBeUndefined());
  it("takes answers in any order and marks blanks as zero", async () => {
    const session = await study.start(T, "test");
    const [first, last] = [idsOf(session)[0]!, idsOf(session).at(-1)!];
    await Promise.all([study.saveAnswer(T, session.id, last, "draft"), study.saveAnswer(T, session.id, last, "because")]);
    expect((await study.current(T, "test"))!.answers).toEqual({ [last]: "because" });
    const { attempts } = await study.finish(T, session.id);
    expect(attempts.map((a) => a.questionId)).toEqual(idsOf(session));
    expect(attempts.at(-1)).toMatchObject({ awarded: 2, max: 2 });
    if (first !== last) expect(attempts[0]!.awarded).toBe(0);
  });
  it("stops taking answers when the time is up, but can still be handed in", async () => {
    const session = await study.start(T, "test", { minutes: 30 });
    expect(session.endsAt).toBe("2026-01-01T09:30:00.000Z");
    const id = idsOf(session)[0]!;
    clock += 30 * 60_000 + 5_000;
    await study.saveAnswer(T, session.id, id, "just in time");
    clock += 60_000;
    await expect(study.saveAnswer(T, session.id, id, "too late")).rejects.toThrow("Time is up");
    expect((await study.finish(T, session.id)).attempts[0]!.answer).toBe("just in time");
  });
  it("won't take an answer to a question that isn't on the paper", async () => {
    const session = await study.start(T, "test");
    await expect(study.saveAnswer(T, session.id, "nope", "x")).rejects.toThrow("isn't on this paper");
  });
});

it("never awards more than the mark scheme allows, and doesn't ask an AI about a blank", async () => {
  await builder.start(T);
  const q = (await store.questions(T)).find((x) => x.type === "written")!;
  expect(await study.answer(T, q.id, "because", "quickfire")).toMatchObject({ awarded: 2, max: 2 });
  ai.calls = [];
  expect(await study.answer(T, q.id, " ", "quickfire")).toMatchObject({ awarded: 0 });
  expect(ai.calls).toEqual([]);
});

describe("the tutor", () => {
  let tutor: Tutor, shown: string, status: string[];
  const ask = (text: string) => tutor.reply(T, text, { onText: (chunk) => { shown += chunk; }, onStatus: (s) => status.push(s) });
  beforeEach(async () => { await builder.start(T); tutor = new Tutor(store, async () => ai, builder, new Temper(), new Moods(new MemoryFiles(), store, new Temper(), Date.now)); shown = ""; status = []; });

  it("streams a reply and remembers the conversation", async () => {
    expect(await ask("Why?")).toBe("Hello there");
    expect(shown).toBe("Hello there");
    await ask("And then?");
    expect(ai.calls.at(-1)!.prompt).toContain("Student: Why?\n\nPerry: Hello there");
    expect(await store.chat(T)).toHaveLength(4);
  });
  it("adds questions when asked, without showing its instruction to the app", async () => {
    ai.chat = "MAKE_QUESTIONS | transport layer | harder ones on UDP";
    ai.calls = [];
    const before = (await store.questions(T)).length;
    const generate = ai.generate.bind(ai);
    ai.generate = async (request) => { const reply = await generate(request); for (const i of (reply as { ideas: { variants: { prompt: string }[] }[] }).ideas) for (const v of i.variants) v.prompt += " harder"; return reply; };
    expect(await ask("Give me harder UDP questions")).toContain("I've added 4 questions on Transport layer");
    expect(shown).toBe("");
    expect(status[0]).toContain("Writing questions on Transport layer");
    expect(ai.asked(QuestionsReply)[0]!.prompt).toContain("harder ones on UDP");
    expect((await store.questions(T)).length).toBe(before + 4);
  });
});

it("renames and removes a topic without touching the others", async () => {
  await builder.start(T);
  const other = await store.createTopic("Computer networks");
  expect(other.id).toBe("computer-networks-2");
  expect(await store.cards(other.id)).toEqual([]);
  await store.changeTopic(T, { name: "Networks" });
  expect((await store.topics()).map((t) => t.name)).toEqual(["Computer networks", "Networks"]);
  await store.removeTopic(T);
  expect((await store.topics()).map((t) => t.id)).toEqual([other.id]);
  expect(await store.questions(T)).toEqual([]);
});
it("never gives a new topic the questions of one that wasn't fully deleted", async () => {
  await builder.start(T);
  await files.remove(`topics/${T}`);
  const again = await store.createTopic("Computer networks");
  expect(await store.questions(again.id)).toEqual([]);
});
it("gives a topic that is made again a new id, because a screen can still hold the old one", async () => {
  await store.removeTopic(T);
  expect((await store.createTopic("Computer networks")).id).not.toBe(T);
});
it("gives cards in the order they are learned, whatever the files are called", async () => {
  const concept = (id: string) => ({ id, name: id, summary: "" }), card = (id: string) => ({ id, conceptId: id, front: "", back: "" });
  await store.saveOutline(T, { categories: [{ id: "zones", name: "Zones", concepts: [concept("b"), concept("a")] }, { id: "addresses", name: "Addresses", concepts: [concept("c")] }], sourceIds: [] });
  await store.addCards(T, "addresses", [card("c")]);
  await store.addCards(T, "zones", [card("a"), card("b")]);
  expect((await store.cards(T)).map((c) => c.id)).toEqual(["b", "a", "c"]);
});
it("writes cards so that a spreadsheet keeps symbols and quotes and runs nothing", () => {
  expect(cardsToCsv([{ id: "1", conceptId: "c", front: 'Is "≤" an order?', back: "=1+1" }])).toBe(`\uFEFF"Is ""≤"" an order?","'=1+1"\r\n`);
});
it("changes one setting without resetting the others", async () => {
  const settings = new SettingsStore(files);
  await settings.update({ theme: "light" });
  await settings.update({ showMarks: "at-end" });
  expect(await settings.get()).toMatchObject({ theme: "light", showMarks: "at-end", topicView: "grid" });
});
