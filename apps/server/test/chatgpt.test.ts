import { once } from "node:events";
import { get, type IncomingMessage } from "node:http";
import { generateKeyPair } from "jose";
import { setTimeout as sleep } from "node:timers/promises";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { z } from "zod";
import type { AiRequest } from "@snow/core";
import { chatGptConnection, type ChatGptOptions } from "../src/connections/chatgpt/index.ts";
import { FakeOpenAi, refuses, says, sends, words } from "./fake-openai.ts";
import { MemorySecrets } from "./memory-secrets.ts";

let openAi: FakeOpenAi, secrets: MemorySecrets, chatGpt: ReturnType<typeof chatGptConnection>;
const connection = (options: Partial<ChatGptOptions> = {}) => chatGptConnection({ secrets, openAi: openAi.openAi, retryMs: [1, 1], ...options });
beforeEach(async () => {
  openAi = await new FakeOpenAi().start();
  secrets = new MemorySecrets();
  chatGpt = connection();
});
afterEach(async () => { await chatGpt.close!(); openAi.stop(); });

/** The student's browser. It follows OpenAI's page back to Snow Study and shows what it ends on. */
const browse = async (url: string) => (await fetch(url)).text();
const signIn = async () => {
  const page = await browse((await chatGpt.connect()).url!);
  await vi.waitFor(async () => expect((await chatGpt.info()).waiting).toBe(false));
  return page;
};
const saved = () => JSON.parse(secrets.values.get("chatgpt")!);
const ask = async (request: Partial<AiRequest & { web: boolean }> = {}) => (await chatGpt.open()).text({ system: "Be brief", prompt: "Hi", ...request });

it("signs in from the browser and lists the models of the plan", async () => {
  expect(await chatGpt.info()).toMatchObject({ ready: false, waiting: false, detail: "Not signed in", models: [] });
  const { url } = await chatGpt.connect();
  expect(await chatGpt.info()).toMatchObject({ ready: false, waiting: true });
  expect(await browse(url!)).toContain("You're signed in");
  await vi.waitFor(async () => expect(await chatGpt.info()).toMatchObject({
    ready: true, waiting: false, detail: "Signed in as sam@example.com",
    models: [{ id: "gpt-big", name: "GPT Big" }, { id: "gpt-small", name: "GPT Small" }],
  }));
  // A new start of Snow Study reads the same sign-in.
  expect(await connection().info()).toMatchObject({ ready: true });
});
it("turns away a reply with the wrong state and still takes the right one", async () => {
  const { url } = await chatGpt.connect();
  const back = new URL(new URL(url!).searchParams.get("redirect_uri")!);
  for (const query of ["", "?code=x&state=guess&client_id=evil", "?error=access_denied&state=guess"]) expect((await fetch(back.href + query)).status).toBe(400);
  // An address that isn't valid mustn't stop Snow Study.
  const [reply] = await once(get({ host: back.hostname, port: back.port, path: "//" }), "response") as [IncomingMessage];
  expect(reply.resume().statusCode).toBe(404);
  expect(await chatGpt.info()).toMatchObject({ waiting: true });
  expect(openAi.exchanges).toEqual([]);
  await browse(url!);
  await vi.waitFor(async () => expect((await chatGpt.info()).ready).toBe(true));
});
it.each([
  ["another sign-in's nonce", async () => ({ nonce: "other" })],
  ["another app's audience", async () => ({ audience: "oaiapp_other" })],
  ["someone else's signature", async () => ({ key: (await generateKeyPair("RS256")).privateKey })],
])("refuses an ID token with %s, and ends the sign-in it came with", async (_what, forge) => {
  openAi.forge = await forge();
  expect(await signIn()).toContain("Nothing was connected");
  expect(await chatGpt.info()).toMatchObject({ ready: false, detail: "The sign-in didn't work, so nothing was connected. Try again." });
  expect(secrets.values.has("chatgpt")).toBe(false);
  await vi.waitFor(() => expect(openAi.revoked).toEqual(["refresh-secret-1"]));
});
it("explains a sign-in without permission to use the plan", async () => {
  openAi.student = "allows sign-in only";
  expect(await signIn()).toContain("wasn't allowed to use your plan");
  expect(await chatGpt.info()).toMatchObject({ ready: false, detail: expect.stringContaining("allow it on ChatGPT's page") });
});
it("explains a sign-in that was cancelled on ChatGPT's page, and lets the student try again", async () => {
  openAi.student = "cancels";
  await signIn();
  expect(await chatGpt.info()).toMatchObject({ ready: false, detail: "The sign-in was cancelled, so nothing was connected." });
  openAi.student = "allows";
  await signIn();
  expect(await chatGpt.info()).toMatchObject({ ready: true });
});
it("opens the same page when the button is pressed twice", async () => {
  const [first, second] = await Promise.all([chatGpt.connect(), chatGpt.connect()]);
  expect(second).toEqual(first);
  expect(await chatGpt.connect()).toEqual(first);
});
it("stops waiting after a while, when the student cancels in Snow Study, and when Snow Study closes", async () => {
  const listening = (url: string) => fetch(new URL(url).searchParams.get("redirect_uri")!).then(() => true, () => false);
  chatGpt = connection({ waitMs: 30 });
  const late = (await chatGpt.connect()).url!;
  await vi.waitFor(async () => expect(await chatGpt.info()).toMatchObject({ waiting: false, detail: expect.stringContaining("wasn't finished in time") }));
  chatGpt = connection();
  const cancelled = (await chatGpt.connect()).url!;
  await chatGpt.disconnect();
  expect(await chatGpt.info()).toMatchObject({ waiting: false, detail: "Not signed in" });
  const closed = (await chatGpt.connect()).url!;
  await chatGpt.close!();
  for (const url of [late, cancelled, closed]) expect(await listening(url)).toBe(false);
});
it("renews once for calls at the same moment, and saves the new token before using it", async () => {
  openAi.tokensLast = 1;
  await signIn();
  openAi.tokensLast = 3600;
  const before = openAi.refreshes, set = secrets.set.bind(secrets);
  vi.spyOn(secrets, "set").mockImplementation(async (name, value) => { await sleep(20); await set(name, value); });
  const savedWhenUsed: string[] = [];
  openAi.replies = [(request, response) => { savedWhenUsed.push(saved().tokens.access); says("Hello")(request, response); }];
  expect(await Promise.all([ask(), ask()])).toEqual(["Hello", "Hello"]);
  expect(openAi.refreshes - before).toBe(1);
  expect(savedWhenUsed).toEqual(Array(2).fill(`access-secret-${openAi.exchanges.length}`));
});
it("renews when a token is turned down early", async () => {
  await signIn();
  await chatGpt.info();
  openAi.dropAccess();
  expect(await ask()).toBe("Hello");
  expect(openAi.refreshes).toBe(1);
});
it("asks to sign in again when ChatGPT has ended the sign-in, and comes back as the same client", async () => {
  await signIn();
  openAi.endSessions();
  await expect(ask()).rejects.toMatchObject({ kind: "auth", message: expect.stringContaining("Sign in again") });
  expect(await chatGpt.info()).toMatchObject({ ready: false, detail: expect.stringContaining("Sign in again") });
  await signIn();
  expect(await chatGpt.info()).toMatchObject({ ready: true });
  const [first, again] = openAi.pages;
  expect([first!.get("client_id"), first!.get("agent_name_hint")]).toEqual(["dynamic_agent_client", "Snow Study"]);
  expect([again!.get("client_id"), again!.get("agent_name_hint"), again!.has("id_token_hint")]).toEqual(["oaiapp_1", null, true]);
  expect(again!.get("ext_agent_host_id")).toBe(first!.get("ext_agent_host_id"));
  for (const once of ["state", "nonce", "code_challenge"]) expect(again!.get(once)).not.toBe(first!.get(once));
});
it("registers again when coming back as the old client doesn't work", async () => {
  await signIn();
  openAi.endSessions();
  await ask().catch(() => undefined);
  openAi.student = "cancels";
  await signIn();
  openAi.student = "allows";
  await signIn();
  expect(openAi.pages.map((p) => p.get("client_id"))).toEqual(["dynamic_agent_client", "oaiapp_1", "dynamic_agent_client"]);
});
it("keeps the sign-in when renewing fails for a passing reason", async () => {
  openAi.tokensLast = 1;
  await signIn();
  const before = saved();
  for (const fault of [{ status: 503, body: {} }, { status: 429, body: { error: "slow_down" } }]) {
    openAi.tokenFault = fault;
    await expect(ask()).rejects.toMatchObject({ kind: "unavailable" });
  }
  openAi.down = true;
  await expect(ask()).rejects.toMatchObject({ kind: "unavailable" });
  expect(saved()).toEqual(before);
});
it("signs out here and at ChatGPT, and says so when ChatGPT can't be told", async () => {
  await signIn();
  await chatGpt.disconnect();
  expect(openAi.revoked).toEqual(["refresh-secret-1"]);
  expect([...secrets.values.keys()]).toEqual(["chatgpt-host-id"]);
  await expect(ask()).rejects.toMatchObject({ kind: "auth" });
  await signIn();
  openAi.down = true;
  await chatGpt.disconnect();
  expect(await chatGpt.info()).toMatchObject({ ready: false, detail: expect.stringContaining("disconnect Snow Study in ChatGPT's settings") });
});

it("sends the material first, with pictures, and streams the reply", async () => {
  await signIn();
  openAi.replies = [says("It is a handshake.")];
  const chunks: string[] = [];
  const ai = await chatGpt.open("gpt-small");
  expect(await ai.text({ system: "Be brief", material: "notes", prompt: "What?", images: [{ mediaType: "image/png", data: new Uint8Array([1, 2, 3]) }], onText: (c) => chunks.push(c) })).toBe("It is a handshake.");
  expect(chunks.join("|")).toBe("It |is |a |handshake.");
  expect(openAi.requests[0]).toMatchObject({ model: "gpt-small", instructions: "Be brief", input: [{ role: "user", content: [{ type: "input_image", image_url: "data:image/png;base64,AQID" }, { type: "input_text", text: "notes" }, { type: "input_text", text: "What?" }] }] });
});
it("reads JSON with words around it, and asks once more when it can't be used", async () => {
  await signIn();
  const schema = z.object({ n: z.number() });
  const generate = async () => (await chatGpt.open()).generate({ system: "s", prompt: "Count", schema });
  openAi.replies = [says("Here you are:\n```json\n{\"n\": 4}\n```")];
  expect(await generate()).toEqual({ n: 4 });
  openAi.requests.length = 0;
  openAi.replies = [says('{"n": "four"}'), says('{"n": 4}')];
  expect(await generate()).toEqual({ n: 4 });
  const second = openAi.requests[1]!.input[0]!.content[0]!.text;
  expect(second).toContain('{"n": "four"}');
  expect(second).toContain("expected number");
  openAi.replies = [says("Sorry, no.")];
  await expect(generate()).rejects.toMatchObject({ kind: "output" });
});
it("says when the plan's limit is reached, before or during a reply", async () => {
  await signIn();
  const limit = { code: "subscription_sharing_usage_limit_exceeded", message: "raw words from OpenAI" };
  for (const reply of [refuses(429, { error: limit }), sends(...words("Half a"), { type: "response.failed", response: { error: limit } }), sends({ type: "error", ...limit })]) {
    openAi.replies = [reply];
    await expect(ask()).rejects.toMatchObject({ kind: "limit", message: "Usage limit reached. Review your plan or this app's limit in ChatGPT settings." });
  }
});
it("never passes off part of a reply as the whole", async () => {
  await signIn();
  openAi.replies = [sends(...words("The first half"))];
  await expect(ask()).rejects.toMatchObject({ kind: "unavailable", message: expect.stringContaining("connection") });
  openAi.replies = [sends(...words("The first half"), { type: "response.incomplete", response: { incomplete_details: { reason: "max_output_tokens" } } })];
  await expect(ask()).rejects.toMatchObject({ kind: "output" });
  openAi.replies = [(_request, response) => { response.writeHead(200, { "content-type": "text/event-stream" }).write("data: {\"type\":\"respo"); setTimeout(() => response.destroy(), 10); }];
  await expect(ask()).rejects.toMatchObject({ kind: "unavailable" });
});
it("tries again when ChatGPT is busy, but not for ever", async () => {
  await signIn();
  const busy = refuses(503, { error: { code: "subscription_sharing_usage_unavailable" } });
  openAi.replies = [busy, busy, says("Back")];
  expect(await ask()).toBe("Back");
  openAi.replies = [busy];
  await expect(ask()).rejects.toMatchObject({ kind: "unavailable" });
});
it("searches the web when the plan allows it, and fails cleanly when it doesn't", async () => {
  await signIn();
  const cite = (url: string, title: string) => ({ type: "response.output_text.annotation.added", annotation: { type: "url_citation", url, title } });
  openAi.replies = [sends(...words("A fact https://a.example/1"), cite("https://a.example/1", "A"), cite("https://b.example/2", "B"), { type: "response.completed", response: {} })];
  expect(await ask({ web: true })).toBe("A fact https://a.example/1\n\nSources:\n- B https://b.example/2");
  expect(openAi.requests.at(-1)!.tools).toEqual([{ type: "web_search" }]);
  openAi.replies = [refuses(400, { error: { code: "subscription_sharing_unsupported_capability", param: "tools[0]" } })];
  await expect(ask({ web: true })).rejects.toMatchObject({ kind: "refused" });
});
it("goes without a chosen effort when the model has none", async () => {
  await signIn();
  openAi.replies = [(request, response) => (request.reasoning ? refuses(400, { error: { code: "unsupported_parameter", param: "reasoning.effort" } }) : says("Fine"))(request, response)];
  expect(await ask({ effort: "high" })).toBe("Fine");
  expect(openAi.requests.map((r) => r.reasoning)).toEqual([{ effort: "high" }, undefined]);
});
it("never lets a token out in an error, in what Settings gets or in a log", async () => {
  const logged = (["log", "error", "warn", "info", "debug"] as const).map((name) => vi.spyOn(console, name));
  const seen: unknown[] = [];
  const note = async () => { seen.push(await chatGpt.info(), await ask().catch((e: Error) => [e.message, e.stack, String(e.cause)])); };
  openAi.tokensLast = 1;
  await signIn();
  await note();
  openAi.replies = [refuses(400, { error: { code: "x", message: "access-secret-1 refresh-secret-1" } })];
  await note();
  openAi.tokenFault = { status: 400, body: { error: "server_said", error_description: "refresh-secret-1" } };
  await note();
  openAi.tokenFault = undefined;
  openAi.endSessions();
  await note();
  expect(JSON.stringify([seen, logged.map((spy) => spy.mock.calls)])).not.toMatch(/-secret-|eyJ/);
  vi.restoreAllMocks();
});
