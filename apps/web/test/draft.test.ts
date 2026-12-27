import { describe, expect, it, vi } from "vitest";
import { maxUploadBytes, SnowError, type Api, type Doubt, type FileData, type TopicChange } from "@snow/shared";
import { Draft, topicName, type Asking } from "../src/features/material/draft.ts";

const file = (name: string, type = "application/pdf") => new File([`text of ${name}`], name, { type });
// Node has no pictures, so here every one is sent as it is.
vi.stubGlobal("createImageBitmap", async () => { throw new Error("Not a picture"); });

/** Remembers what was saved, and refuses what `refuse` returns an error for. */
function fakeApi(refuse: (call: string) => SnowError | undefined = () => undefined, doubt: Doubt | null = null) {
  const purposes: string[] = [], topics = new Map<string, string>(), sources: string[] = [], built: string[] = [];
  const attempt = (call: string) => { const error = refuse(call); if (error) throw error; };
  const api = {
    createTopic: async (name: string) => { attempt("createTopic"); const id = `topic-${topics.size + 1}`; topics.set(id, name); return { id, name, createdAt: "" }; },
    changeTopic: async (id: string, { name, purpose }: TopicChange) => {
      if (!topics.has(id)) throw new SnowError("That topic doesn't exist.", "missing");
      if (name) topics.set(id, name);
      if (purpose) purposes.push(purpose);
      return { id, name, createdAt: "" };
    },
    doubt: async () => { attempt("doubt"); return doubt; },
    addText: async (topic: string, text: string, name = "") => { attempt("addText"); sources.push(`${topic}: ${name}`); return { characters: text.length }; },
    addFile: async (topic: string, { name }: FileData) => { attempt(name); sources.push(`${topic}: ${name}`); return { characters: 1000 }; },
    build: async (topic: string) => { attempt("build"); built.push(topic); },
  } as unknown as Api;
  return { api, topics, sources, built, purposes };
}
/** For a student who lets the AI read it, and material that it is sure about. */
const unasked: Asking = { go: async () => true, purpose: async () => { throw new Error("There was nothing to ask."); } };
const states = (draft: Draft) => draft.get().parts.map(({ name, state }) => `${name} ${state}`);

describe("making a topic", () => {
  it("saves everything in order, starts preparing it, and leaves an empty draft", async () => {
    const { api, topics, sources, built } = fakeApi(), draft = new Draft();
    draft.addFiles([file("a.pdf"), file("b.pdf")]); draft.write("Chapter 1\nTrees"); draft.rename("  Graphs ");
    expect(await draft.send(api, unasked)).toBe("topic-1");
    expect([...topics.values()]).toEqual(["Graphs"]);
    expect(sources).toEqual(["topic-1: Chapter 1", "topic-1: a.pdf", "topic-1: b.pdf"]);
    expect(built).toEqual(["topic-1"]);
    expect(draft.get()).toMatchObject({ text: "", parts: [], busy: false, topic: undefined });
  });

  it("saves what the student says the topic is for before the AI reads anything", async () => {
    const { api, purposes, built } = fakeApi(), draft = new Draft();
    draft.write("Some notes"); draft.rename("Graphs"); draft.say("  Final year coursework ");
    await draft.send({ ...api, addText: async (...given) => { expect(purposes).toEqual(["Final year coursework"]); return api.addText(...given); } }, unasked);
    expect([purposes, built, draft.get().purpose]).toEqual([["Final year coursework"], ["topic-1"], ""]);
  });

  it("adds nothing twice when one file fails and the student tries again", async () => {
    let broken = true;
    const { api, topics, sources, built } = fakeApi((call) => (call === "b.pdf" && broken ? new SnowError("No text was found in this file.", "invalid") : undefined)), draft = new Draft();
    draft.write("Some notes"); draft.addFiles([file("a.pdf"), file("b.pdf"), file("c.pdf")]);
    expect(await draft.send(api, unasked)).toBeUndefined();
    expect(states(draft)).toEqual(["Some notes added", "a.pdf added", "b.pdf failed", "c.pdf added"]);
    expect(draft.get().parts[2]!.why).toBe("No text was found in this file.");
    expect(built).toEqual([]);
    broken = false; draft.rename("A better name");
    expect(await draft.send(api, unasked)).toBe("topic-1");
    expect([...topics.values()]).toEqual(["A better name"]);
    expect(sources).toEqual(["topic-1: Some notes", "topic-1: a.pdf", "topic-1: c.pdf", "topic-1: b.pdf"]);
  });

  it("refuses a file that is too big at once, and still when it is sent", async () => {
    const { api, sources } = fakeApi(), draft = new Draft(), film = file("lecture.mp4", "video/mp4");
    Object.defineProperty(film, "size", { value: maxUploadBytes + 1 });
    draft.addFiles([film, file("a.pdf")]);
    expect(draft.get().parts[0]).toMatchObject({ state: "failed", why: "That's too big. Snow Study takes up to 50 MB at a time." });
    expect(await draft.send(api, unasked)).toBeUndefined();
    expect(states(draft)).toEqual(["lecture.mp4 failed", "a.pdf added"]);
    expect(sources).toEqual(["topic-1: a.pdf"]);
  });

  it("carries on without a file that was removed", async () => {
    const { api, built } = fakeApi((call) => (call === "b.zip" ? new SnowError("Not this kind.", "invalid") : undefined)), draft = new Draft();
    draft.addFiles([file("a.pdf"), file("b.zip")]);
    await draft.send(api, unasked);
    draft.remove(draft.get().parts[1]!.id);
    expect(await draft.send(api, unasked)).toBe("topic-1");
    expect(built).toEqual(["topic-1"]);
  });

  it("keeps the text when the topic can't be made", async () => {
    let offline = true;
    const { api, topics } = fakeApi((call) => (call === "createTopic" && offline ? new SnowError("Snow Study isn't answering.", "unavailable") : undefined)), draft = new Draft();
    draft.write("Some notes");
    expect(await draft.send(api, unasked)).toBeUndefined();
    expect(draft.get().problem).toEqual({ message: "Snow Study isn't answering.", kind: "unavailable" });
    offline = false;
    expect(await draft.send(api, unasked)).toBe("topic-1");
    expect(topics.size).toBe(1);
  });

  it("still opens the topic when no AI is connected, because everything is saved", async () => {
    const { api, sources } = fakeApi((call) => (call === "build" ? new SnowError("Connect an AI on the Your AI page first.", "auth") : undefined)), draft = new Draft();
    draft.addFiles([file("a.pdf")]);
    expect(await draft.send(api, unasked)).toBe("topic-1");
    expect(sources).toHaveLength(1);
  });

  it("says that an AI is needed when a picture can't be read without one", async () => {
    const { api } = fakeApi((call) => (call === "board.jpg" ? new SnowError("Connect an AI on the Your AI page first.", "auth") : undefined)), draft = new Draft();
    draft.addFiles([file("a.pdf"), file("board.jpg", "image/jpeg")]);
    expect(await draft.send(api, unasked)).toBeUndefined();
    expect(draft.get().problem?.kind).toBe("auth");
  });

  it("starts again when the half-made topic was deleted meanwhile", async () => {
    let broken = true;
    const { api, topics, sources } = fakeApi((call) => (call === "b.pdf" && broken ? new SnowError("Try again.", "unavailable") : undefined)), draft = new Draft();
    draft.addFiles([file("a.pdf"), file("b.pdf")]);
    await draft.send(api, unasked);
    topics.clear(); sources.length = 0; broken = false;
    await draft.send(api, unasked);
    expect(sources).toEqual(["topic-1: a.pdf", "topic-1: b.pdf"]);
  });

  it("keeps what is typed or refused while the rest is on its way", async () => {
    const { api } = fakeApi(), draft = new Draft(), film = file("lecture.mp4", "video/mp4");
    Object.defineProperty(film, "size", { value: maxUploadBytes + 1 });
    draft.addFiles([file("board.jpg", "image/jpeg")]); draft.rename("Graphs");
    const sent = draft.send(api, unasked);
    draft.write("Something else"); draft.addFiles([film]);
    expect(await sent).toBe("topic-1");
    expect(draft.get()).toMatchObject({ text: "Something else", parts: [{ name: "lecture.mp4", state: "failed" }], topic: undefined });
  });

  it("ignores a second press while the first is still going", async () => {
    const { api, topics } = fakeApi(), draft = new Draft();
    draft.write("Notes");
    await Promise.all([draft.send(api, unasked), draft.send(api, unasked)]);
    expect(topics.size).toBe(1);
  });
});

describe("when the AI can't tell what the material is for", () => {
  const doubt: Doubt = { question: "Which module is this?", guesses: ["Compilers"] };
  const send = async (answer: string, refuse?: (call: string) => SnowError | undefined) => {
    const fake = fakeApi(refuse, doubt), draft = new Draft(), asked: Doubt[] = [];
    draft.write("a b c"); draft.rename("Week 1");
    const topic = await draft.send(fake.api, { ...unasked, purpose: async (question) => { asked.push(question); expect([fake.sources.length, fake.built.length, draft.get().reading]).toEqual([1, 0, true]); return answer; } });
    expect(draft.get()).toMatchObject({ busy: false });
    return { ...fake, topic, asked };
  };
  it("asks once everything is in, and prepares the topic with the answer", async () => {
    const { asked, purposes, built, topic } = await send(" Compilers, for the exam ");
    expect([asked, purposes, built, topic]).toEqual([[doubt], ["Compilers, for the exam"], ["topic-1"], "topic-1"]);
  });
  it("prepares the topic as it is when the student skips it", async () => {
    const { purposes, built } = await send("");
    expect([purposes, built]).toEqual([[], ["topic-1"]]);
  });
  it("doesn't ask, or wait, when finding out fails", async () => {
    const { asked, built } = await send("", (call) => (call === "doubt" ? new SnowError("Usage limit reached.", "limit") : undefined));
    expect([asked, built]).toEqual([[], ["topic-1"]]);
  });
  it("carries on by itself when the AI takes too long", async () => {
    vi.useFakeTimers();
    const { api, built } = fakeApi(), draft = new Draft();
    api.doubt = () => new Promise(() => {});
    draft.write("a b c"); draft.rename("Week 1");
    const sent = draft.send(api, unasked);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(await sent).toBe("topic-1");
    expect(built).toEqual(["topic-1"]);
    vi.useRealTimers();
  });
});

it("tells the student how much there is before the AI reads any of it, and only saves it if they would rather wait", async () => {
  const { api, sources, built } = fakeApi((call) => (call === "doubt" ? new SnowError("Nothing may be read yet.", "limit") : undefined)), draft = new Draft(), told: number[] = [];
  draft.write("a b c"); draft.addFiles([file("a.pdf")]);
  expect(await draft.send(api, { ...unasked, go: async (characters) => { told.push(characters); return false; } })).toBe("topic-1");
  expect([told, sources.length, built]).toEqual([[1005], 2, []]);
  expect(draft.get()).toMatchObject({ text: "", parts: [], busy: false });
});

it("adds to an existing topic without renaming it", async () => {
  const { api, topics, sources } = fakeApi(), draft = new Draft("old-topic");
  draft.addFiles([file("a.pdf")]);
  expect(await draft.send(api, unasked)).toBe("old-topic");
  expect(topics.size).toBe(0);
  expect(sources).toEqual(["old-topic: a.pdf"]);
  expect(draft.get().topic).toBe("old-topic");
});

describe("what a topic is called", () => {
  const called = (names: string[], text = "", name?: string) => {
    const draft = new Draft();
    draft.addFiles(names.map((n) => file(n, /\.(png|jpg)$/.test(n) ? "image/png" : "application/pdf"))); draft.write(text);
    if (name !== undefined) draft.rename(name);
    return topicName(draft.get());
  };
  it("comes from the first document until the student types one", () => {
    expect(called(["IMG_2031.jpg", "COMP2321_week-3 (1).pdf", "other.pdf"])).toBe("COMP2321 week 3");
    expect(called(["lecture notes.final.docx"])).toBe("Lecture notes.final");
    expect(called(["第3章 微积分.pdf"])).toBe("第3章 微积分");
    expect(called(["02 - paging.pdf"])).toBe("Paging");
    expect(called(["3D graphics.pdf"])).toBe("3D graphics");
    expect(called(["2026 exam.pdf"])).toBe("2026 exam");
    expect(called(["a.pdf"], "", "Mine")).toBe("Mine");
    expect(called(["a.pdf"], "", "")).toBe("");
  });
  it("comes from a heading at the top of pasted notes when there is no document", () => {
    expect(called([], "\n# Virtual memory\n\nPaging divides memory into frames.")).toBe("Virtual memory");
    expect(called([], "Paging divides memory")).toBe("");
    expect(called([], `${"A long first line of prose ".repeat(4)}\nMore`)).toBe("");
  });
});
