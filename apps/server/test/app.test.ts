import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import JSZip from "jszip";
import { seeded } from "@slate/engine";
import type { Question, Session } from "@slate/shared";
import { ContentBuilder } from "../src/content/builder.ts";
import { CardsReply, OutlineReply, QuestionsReply } from "../src/content/schemas.ts";
import { createApp } from "../src/http/app.ts";
import { readFile } from "../src/ingest/index.ts";
import { Files } from "../src/storage/files.ts";
import { SettingsStore } from "../src/storage/settings-store.ts";
import { TopicStore } from "../src/storage/topic-store.ts";
import { StudyService } from "../src/study/study-service.ts";
import { FakeAi } from "./fake-ai.ts";

let dir: string, ai: FakeAi, store: TopicStore, builder: ContentBuilder, app: ReturnType<typeof createApp>;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "study-test-"));
  ai = new FakeAi();
  const files = new Files(dir), getProvider = async () => ai, random = seeded(1);
  store = new TopicStore(files);
  builder = new ContentBuilder({ store, getProvider, findImage: async () => undefined, random });
  app = createApp({ store, settings: new SettingsStore(files), builder, study: new StudyService(store, getProvider, random), getProvider });
});
afterEach(async () => { await app.close(); await rm(dir, { recursive: true, force: true }); });

const call = async (method: "GET" | "POST" | "PATCH" | "PUT", url: string, payload?: object, headers = {}) => {
  const r = await app.inject({ method, url, headers: { host: "localhost:4310", ...headers }, ...(payload ? { payload } : {}) });
  return { status: r.statusCode, text: r.body, json: () => JSON.parse(r.body), raw: r.rawPayload };
};
const built = async () => {
  await call("POST", "/api/topics", { name: "Computer networks" });
  await call("POST", "/api/topics/computer-networks/text", { text: "TCP and UDP" });
  await builder.start("computer-networks");
};
const T = "/api/topics/computer-networks";

it("builds a topic and files its questions under topic and category folders", async () => {
  await built();
  expect(await readdir(join(dir, "questions/computer-networks/transport-layer"))).toEqual(["tcp.json", "udp.json"]);
  const questions = await store.questions("computer-networks");
  expect(questions).toHaveLength(4); // the broken multiple choice is dropped
  for (const q of questions) if (q.type === "mcq") expect(q.options[q.answerIndex]).toBe("right");
  expect(await builder.status("computer-networks")).toMatchObject({ state: "done", gaps: [], done: 3, total: 3 });
});
it("keeps topics separate", async () => {
  await built();
  await call("POST", "/api/topics", { name: "Computer networks" });
  expect((await call("GET", "/api/topics/computer-networks-2/cards")).json()).toEqual([]);
});
it("keeps researched links in notes and drops invented ones", async () => {
  await built();
  const [section] = (await call("GET", `${T}/notes`)).json();
  expect(section.blocks[1].sourceUrl).toBe("https://example.org/real");
  expect(section.blocks[2].sourceUrl).toBeUndefined();
});
it("carries on from where a failed build stopped", async () => {
  ai.failOn = CardsReply;
  await expect(built()).rejects.toThrow("stopped");
  expect((await builder.status("computer-networks")).state).toBe("failed");
  ai.failOn = undefined; ai.calls = [];
  await builder.start("computer-networks");
  expect(ai.calls.filter((c) => [OutlineReply, QuestionsReply].includes((c as never as { schema: never }).schema))).toEqual([]);
  expect(await store.questions("computer-networks")).toHaveLength(4);
});
it("adds only what is new when more material arrives", async () => {
  await built();
  const before = (await store.questions("computer-networks")).map((q) => q.id);
  ai.outlines = [{ categories: [{ name: "Transport layer", concepts: [{ name: "TCP", summary: "s" }, { name: "QUIC", summary: "s" }] }] }];
  await call("POST", `${T}/text`, { text: "QUIC" });
  await builder.start("computer-networks");
  const after = await store.questions("computer-networks");
  expect(after).toHaveLength(6);
  expect(after.map((q) => q.id)).toEqual(expect.arrayContaining(before));
  expect((await store.cards("computer-networks")).map((c) => c.front)).toEqual(["TCP?", "UDP?", "QUIC?"]);
});
it("resumes a smart session on the exact step, then opens quickfire", async () => {
  await built();
  expect((await call("GET", `${T}/quickfire`)).json()).toEqual({ question: null });
  let session: Session = (await call("POST", `${T}/sessions`, { mode: "smart" })).json();
  while (!session.finishedAt) {
    const step = session.steps[session.position]!;
    const r = await call("POST", `${T}/sessions/${session.id}/advance`, { position: session.position, ...(step.kind === "question" ? { answer: "0" } : {}) });
    expect(r.status).toBe(200);
    session = r.json().session;
    if (!session.finishedAt) expect((await call("POST", `${T}/sessions`, { mode: "smart" })).json()).toMatchObject({ id: session.id, position: session.position });
  }
  expect((await call("POST", `${T}/sessions/${session.id}/advance`, { position: 0 })).status).toBe(409);
  expect((await call("GET", `${T}/quickfire`)).json().question).toBeTruthy();
  expect((await call("GET", `${T}/progress`)).json().smartCoverage).toEqual({ covered: 2, total: 2 });
});
it("never awards more than the mark scheme allows", async () => {
  await built();
  const q = (await store.questions("computer-networks")).find((x) => x.type === "written")!;
  expect((await call("POST", `${T}/quickfire`, { questionId: q.id, answer: "because" })).json()).toMatchObject({ awarded: 2, max: 2 });
  ai.calls = [];
  expect((await call("POST", `${T}/quickfire`, { questionId: q.id, answer: " " })).json()).toMatchObject({ awarded: 0 });
  expect(ai.calls).toEqual([]);
});
it("doesn't send answers with questions", async () => {
  await built();
  for (const q of (await call("GET", `${T}/questions`)).json() as Question[]) for (const secret of ["answerIndex", "markScheme", "modelAnswer"]) expect(q).not.toHaveProperty(secret);
});
it("downloads cards and notes", async () => {
  await built();
  expect((await call("GET", `${T}/cards.csv`)).text).toContain(`"TCP?","'=1+1"`);
  expect((await call("GET", `${T}/notes.pdf`)).raw.subarray(0, 5).toString()).toBe("%PDF-");
});
it("streams chat and remembers it", async () => {
  await built();
  expect((await call("POST", `${T}/chat`, { text: "Why?" })).text).toContain(`"text":"Hello"`);
  expect((await call("GET", `${T}/chat`)).json()).toHaveLength(2);
});
it("changes one setting without resetting others, and never returns the key", async () => {
  await call("PATCH", "/api/settings", { theme: "dark" });
  await call("PATCH", "/api/settings", { showMarks: "at-end" });
  await call("PUT", "/api/settings/api-key", { apiKey: "secret-value" });
  const r = await call("GET", "/api/settings");
  expect(r.json()).toMatchObject({ theme: "dark", showMarks: "at-end", hasApiKey: true });
  expect(r.text).not.toContain("secret-value");
});
it("refuses other websites and paths outside the data folder", async () => {
  expect((await call("GET", "/api/topics", undefined, { origin: "https://evil.example" })).status).toBe(403);
  expect((await call("GET", "/api/topics", undefined, { host: "evil.example" })).status).toBe(403);
  expect((await call("GET", "/api/topics/..%2F..%2Fetc")).status).toBe(400);
  expect(() => new Files(dir).path("..", "x")).toThrow();
});
it("reads slides in order and explains files it can't read", async () => {
  const zip = new JSZip();
  zip.file("ppt/slides/slide10.xml", "<a:p><a:t>Last</a:t></a:p>");
  zip.file("ppt/slides/slide2.xml", "<a:p><a:t>R&amp;D</a:t></a:p>");
  const text = await readFile("deck.pptx", await zip.generateAsync({ type: "nodebuffer" }), async () => ai);
  expect(text).toBe("Slide 1\nR&D\n\nSlide 2\nLast");
  await expect(readFile("a.exe", Buffer.from("x"), async () => ai)).rejects.toThrow("supported type");
  await expect(readFile("a.txt", Buffer.from(" "), async () => ai)).rejects.toThrow("No text");
});
