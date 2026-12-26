import { beforeEach, expect, it, vi } from "vitest";
import { createSlate, MemoryFiles } from "@slate/core";
import { SlateError, type Api, type ConnectionInfo, type Release } from "@slate/shared";
import { QuestionsReply } from "../src/content/schemas.ts";
import { FakeAi } from "./fake-ai.ts";

let ai: FakeAi, slate: Api, topic: string, ways: ConnectionInfo[], opened: string[], bugs: unknown[], release: Release | undefined;
const way = (id: string, ready: boolean): ConnectionInfo => ({ id, name: id, about: "", setup: "installed", ready, detail: "", models: [] });
const built = async (state: string) => vi.waitFor(async () => expect((await slate.topic(topic)).build.state).toBe(state));

beforeEach(async () => {
  ai = new FakeAi(); ways = [way("phone", false), way("laptop", true)]; opened = []; bugs = []; release = undefined;
  slate = createSlate({
    files: new MemoryFiles(),
    connections: { list: async () => ways, connect: async () => ({}), disconnect: async () => {}, open: async (id) => { opened.push(id); return ai; } },
    readUpload: async () => ({ text: "", type: "text/plain" }), makePdf: async () => new Uint8Array(), findImage: async () => undefined, findRelease: async () => release, version: "0.9.0", onBug: (error) => bugs.push(error),
  });
  topic = (await slate.createTopic("Computer networks")).id;
  await slate.addText(topic, "TCP and UDP");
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
  const more = slate.moreQuestions(topic, "transport-layer", "harder ones");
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
  expect(await slate.moreQuestions(topic, "transport-layer")).toBe(1);
  const { prompt } = ai.calls[0]!;
  expect(prompt).toContain("- TCP: s");
  expect(prompt).not.toContain("- UDP: s");
  expect(prompt).toContain("More variations of exactly these ideas, keeping each idea's wording: why TCP");
  expect((await slate.topic(topic)).gaps).toEqual([]);
});
