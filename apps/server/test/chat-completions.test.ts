import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import type { TextRequest } from "@snow/core";
import { keyConnections, openRouterConnection } from "../src/connections/chat-completions/index.ts";
import { MemorySecrets } from "./memory-secrets.ts";

const key = "sk-pretend_key.0123456789";
type Json = Record<string, unknown>;
type Answer = (url: string) => Response;

/** What the company sends back, one entry for each request. The last one is used again. */
let replies: Answer[], sent: { url: string; authorization: string | null; body: Json }[], secrets: MemorySecrets;
let listed: Json[];
/** What OpenRouter says about the student's account. */
let account: Json | undefined;
beforeEach(() => { replies = [says("Hello")]; sent = []; secrets = new MemorySecrets(); listed = [{ id: "kimi-k3.1-pro" }]; account = undefined; });

const network: typeof fetch = async (input, init) => {
  const url = String(input);
  if (url.includes("/models")) { if (new Headers(init?.headers).get("authorization") !== `Bearer ${key}`) return failure(401, {})(url); return Response.json({ object: "list", data: listed }); }
  if (url.endsWith("/key")) return account ? Response.json({ data: account }) : failure(500, {})(url);
  sent.push({ url, authorization: new Headers(init?.headers).get("authorization"), body: JSON.parse(String(init?.body)) as Json });
  return (replies.length > 1 ? replies.shift()! : replies[0]!)(url);
};
const failure = (status: number, error: Json, headers: Record<string, string> = {}): Answer => () => Response.json({ error }, { status, headers });
const stream = (...events: (Json | string)[]): Answer => () => new Response(events.map((e) => `data: ${typeof e === "string" ? e : JSON.stringify(e)}\n\n`).join(""), { headers: { "content-type": "text/event-stream" } });
const piece = (content: string | null, finish_reason: string | null = null) => ({ choices: [{ index: 0, delta: { content }, finish_reason }] });
const says = (text: string, end = "stop") => stream({ choices: [{ delta: { role: "assistant", reasoning_content: "Hmm" }, finish_reason: null }] }, ...text.split(/(?<= )/).map((word) => piece(word)), piece(null, end), { choices: [], usage: { total_tokens: 3 } }, "[DONE]");

const options = () => ({ secrets, fetch: network, retryMs: [1, 1] });
const company = (id: string) => keyConnections(options()).find((c) => c.id === id)!;
const ask = async (request: Partial<TextRequest> = {}, id = "kimi", model?: string) => { secrets.values.set(id, key); return (await company(id).open(model)).text({ system: "Be brief", prompt: "Hi", ...request }); };

describe("a key", () => {
  it.each(["gemini", "kimi", "openai", "deepseek"])("for %s is saved only once the company has accepted it", async (id) => {
    expect(await company(id).info()).toMatchObject({ id, setup: "key", ready: false, models: [] });
    await expect(company(id).connect("sk-another_key.0123456789")).rejects.toMatchObject({ kind: "auth" });
    expect(secrets.values.size).toBe(0);
    await company(id).connect(`  ${key}\n`);
    expect(await company(id).info()).toMatchObject({ ready: true });
    await company(id).disconnect();
    expect(secrets.values.size).toBe(0);
  });
  it("is refused without a request when it can't be one, and never repeated in the error", async () => {
    for (const pasted of [undefined, "", "sk", `KEY="${key}"`, `${key}\n${key}`]) {
      const error = await company("kimi").connect(pasted).catch((e: unknown) => e);
      expect(error).toMatchObject({ kind: "invalid", message: expect.stringContaining("platform.kimi.ai") as string });
      expect(String(error)).not.toContain("pretend");
    }
  });
});

describe("the models", () => {
  const names = async (id: string, ...ids: string[]) => { listed = ids.map((model) => ({ id: model })); secrets.values.set(id, key); return (await company(id).info()).models.map((m) => m.name); };
  it("are the ones that can write, with the best to start with first", async () => {
    expect(await names("gemini", "models/gemini-3.8-flash", "models/gemini-4-neon", "models/gemini-4-hydrogen", "models/gemini-embedding-001", "models/gemini-3-pro-image-preview", "models/veo-3")).toEqual(["Gemini 4 Hydrogen", "Gemini 3.8 Flash", "Gemini 4 Neon"]);
    expect(await names("openai", "gpt-4o", "gpt-6-luna", "gpt-6.2-sol", "gpt-6.2-sol-2026-11-01", "gpt-6-pro", "gpt-6.3-astra", "gpt-realtime-2", "whisper-1")).toEqual(["GPT 6.2 Sol", "GPT 6.3 Astra", "GPT 6 Luna"]);
    expect(await names("deepseek", "deepseek-flash", "deepseek-v4-pro")).toEqual(["DeepSeek V4 Pro", "DeepSeek Flash"]);
    expect(await names("kimi", "moonshot-v1-8k", "kimi-k2.7-code", "kimi-k3", "kimi-k3.1-pro")).toEqual(["Kimi K3.1 Pro", "Kimi K3"]);
  });
  it("start with the first, unless the student has picked one", async () => {
    listed = [{ id: "kimi-k3" }, { id: "kimi-k3.1-pro" }];
    await ask(); await ask({}, "kimi", "kimi-k3");
    expect(sent.map((r) => r.body.model)).toEqual(["kimi-k3.1-pro", "kimi-k3"]);
  });
});

describe("a request", () => {
  it("puts the material first and streams the reply", async () => {
    const pieces: string[] = [];
    expect(await ask({ material: "Notes", images: [{ mediaType: "image/png", data: new Uint8Array([1, 2]) }], onText: (text) => pieces.push(text) })).toBe("Hello");
    expect(await ask({ material: "Notes" })).toBe("Hello");
    expect(pieces).toEqual(["Hello"]);
    expect(sent[0]).toMatchObject({ url: "https://api.moonshot.ai/v1/chat/completions", authorization: `Bearer ${key}`, body: { stream: true, messages: [{ role: "system", content: "Be brief" }, { role: "user", content: [{ type: "image_url", image_url: { url: "data:image/png;base64,AQI=" } }, { type: "text", text: "Notes\n\nHi" }] }] } });
    expect(sent[1]!.body.messages).toContainEqual({ role: "user", content: "Notes\n\nHi" });
  });
  it("says how hard to think in the company's own words", async () => {
    listed = [{ id: "kimi-k3.1-pro" }, { id: "gpt-6.2-sol" }];
    for (const effort of ["low", "medium"] as const) { await ask({ effort }); await ask({ effort }, "openai"); }
    expect(sent.map((r) => r.body.reasoning_effort)).toEqual(["low", "low", "high", "medium"]);
  });
  it("is sent again without that when the model doesn't take it", async () => {
    replies = [failure(400, { message: "Unsupported parameter: reasoning_effort" }), says("Hello")];
    expect(await ask()).toBe("Hello");
    expect(sent.map((r) => "reasoning_effort" in r.body)).toEqual([true, false]);
  });
  it("gets a reply with a shape, and asks once more when the first can't be read", async () => {
    replies = [says("Sure: {\"n\": \"one\"}"), says("```json\n{\"n\": 1}\n```")];
    secrets.values.set("kimi", key);
    expect(await (await company("kimi").open()).generate({ system: "s", prompt: "p", schema: z.object({ n: z.number() }) })).toEqual({ n: 1 });
  });
  it("is tried again when the fault may pass", async () => {
    replies = [failure(429, { type: "rate_limit_reached_error" }), failure(503, {}), says("Hello")];
    expect(await ask()).toBe("Hello");
    expect(sent).toHaveLength(3);
  });
});

describe("what goes wrong", () => {
  it.each<[string, Answer, string, RegExp, number]>([
    ["a bad key, as Google says it", () => Response.json([{ error: { code: 400, status: "INVALID_ARGUMENT", message: "API key not valid. Please pass a valid API key." } }], { status: 400 }), "auth", /didn't accept your key/, 1],
    ["no credit, as Kimi says it", failure(429, { type: "exceeded_current_quota_error", message: "private" }), "limit", /run out of credit.*platform\.kimi\.ai/, 1],
    ["no credit, as OpenRouter says it", failure(402, { code: 402, message: "private" }), "limit", /run out of credit/, 1],
    ["today's free requests used up", failure(429, { code: 429, message: "Rate limit exceeded: free-models-per-day. Add 10 credits to unlock more" }), "limit", /all of today's free requests/, 1],
    ["free models that the account doesn't allow", failure(404, { code: 404, message: "No endpoints found matching your data policy (Free model publication)" }), "missing", /settings\/privacy/, 1],
    ["too many requests", failure(429, { type: "rate_limit_reached_error" }), "limit", /limit of your Kimi account/, 3],
    ["a long wait", failure(429, {}, { "retry-after": "3600" }), "limit", /limit of your Kimi account/, 1],
    ["a missing model", failure(404, { type: "resource_not_found_error" }), "missing", /can't use this model/, 1],
    ["too much material", failure(400, { type: "invalid_request_error", message: "Input token length too long" }), "invalid", /too much material/, 1],
    ["a request it doesn't take", failure(400, { message: "private" }), "invalid", /couldn't use that request/, 1],
    ["a fault of its own", failure(500, { message: "private" }), "unavailable", /isn't answering properly/, 3],
    ["an error in the middle of a reply", stream(piece("Hel"), { error: { code: 502, message: "private" }, choices: [{ delta: { content: "" }, finish_reason: "error" }] }), "unavailable", /isn't answering properly/, 1],
    ["a reply that breaks off", stream(piece("Hel")), "unavailable", /can't be reached/, 1],
    ["a reply that is too long", says("Hel", "length"), "output", /stopped before the end/, 1],
    ["a refusal", says("", "content_filter: SAFETY"), "refused", /declined/, 1],
    ["no connection", () => { throw new TypeError("private"); }, "unavailable", /can't be reached/, 1],
  ])("explains %s", async (_what, reply, kind, words, tries) => {
    replies = [reply];
    const error = await ask().catch((e: unknown) => e);
    expect(error).toMatchObject({ kind, message: expect.stringMatching(words) as string });
    expect(String(error)).not.toMatch(/private|pretend/);
    expect(sent).toHaveLength(tries);
  });
  it("says that it can't search the web", async () => {
    await expect(ask({ web: true })).rejects.toMatchObject({ kind: "unavailable" });
    expect(sent).toEqual([]);
  });
});

describe("OpenRouter's sign-in", () => {
  let router: ReturnType<typeof openRouterConnection>;
  beforeEach(() => { router = openRouterConnection(options()); listed = [{ id: "z-ai/glm", name: "Z.ai: GLM" }, { id: "moonshotai/kimi", name: "MoonshotAI: Kimi" }, { id: "~google/gemini-flash-latest", name: "Google: Gemini Flash Latest" }]; });
  afterEach(() => router.close!());
  const page = async () => new URL((await router.connect()).url!);
  const back = (from: URL, reply: Record<string, string>) => fetch(`${from.searchParams.get("callback_url")!}?${new URLSearchParams(reply)}`);

  it("swaps the code for a key, and lists the models by company", async () => {
    const from = await page(), state = from.searchParams.get("state")!;
    expect(from.origin + from.pathname).toBe("https://openrouter.ai/auth");
    expect(from.searchParams.get("callback_url")).toMatch(/^http:\/\/localhost:\d+\/callback$/);
    expect(await router.info()).toMatchObject({ ready: false, waiting: true });
    replies = [() => Response.json({ key })];
    expect((await back(from, { code: "c", state: "guess" })).status).toBe(400);
    expect(sent).toEqual([]);
    expect(await (await back(from, { code: "c", state })).text()).toContain("You're signed in");
    expect(sent[0]).toMatchObject({ url: "https://openrouter.ai/api/v1/auth/keys", authorization: null, body: { code: "c", code_challenge_method: "S256" } });
    const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(sent[0]!.body.code_verifier)));
    expect(Buffer.from(hash).toString("base64url")).toBe(from.searchParams.get("code_challenge"));
    await vi.waitFor(async () => expect(await router.info()).toMatchObject({ ready: true, waiting: false, detail: "Signed in.", models: [{ id: "~google/gemini-flash-latest" }, { id: "openrouter/free" }, { id: "moonshotai/kimi" }, { id: "z-ai/glm" }] }));
    replies = [says("Hello")];
    expect(await (await router.open()).text({ system: "s", prompt: "p", effort: "low" })).toBe("Hello");
    expect(sent[1]).toMatchObject({ authorization: `Bearer ${key}`, body: { model: "~google/gemini-flash-latest", reasoning: { effort: "low" } } });
    await router.disconnect();
    expect(await router.info()).toMatchObject({ ready: false, detail: expect.stringContaining("delete Snow Study's key") as string });
    expect(secrets.values.size).toBe(0);
  });
  it("starts someone without credit on the free models and says how many requests are left", async () => {
    account = { is_free_tier: true, free_model_daily_requests: { limit: 50, used: 13, remaining: 37 } };
    secrets.values.set("openrouter", key);
    const { detail, models } = await router.info();
    expect(detail).toBe("Signed in. 37 of 50 free requests left today.");
    expect(models.map((m) => m.id)).toEqual(["openrouter/free", "~google/gemini-flash-latest", "moonshotai/kimi", "z-ai/glm"]);
    await (await router.open()).text({ system: "s", prompt: "p" });
    await (await router.open("z-ai/glm")).text({ system: "s", prompt: "p" });
    expect(sent.map(({ body }) => body.model)).toEqual(["openrouter/free", "z-ai/glm"]);
  });
  it("starts someone with credit on a paid model, even when OpenRouter says nothing about today", async () => {
    account = { is_free_tier: false, free_model_daily_requests: null };
    secrets.values.set("openrouter", key);
    expect(await router.info()).toMatchObject({ detail: "Signed in.", models: [{ id: "~google/gemini-flash-latest" }, { id: "openrouter/free" }, {}, {}] });
    await (await router.open()).text({ system: "s", prompt: "p" });
    expect(sent[0]).toMatchObject({ body: { model: "~google/gemini-flash-latest" } });
  });
  it("connects nothing when OpenRouter turns the code down", async () => {
    const from = await page();
    replies = [failure(403, { message: "private" })];
    expect(await (await back(from, { code: "c", state: from.searchParams.get("state")! })).text()).toContain("Nothing was connected");
    await vi.waitFor(async () => expect(await router.info()).toMatchObject({ ready: false, waiting: false, detail: expect.stringContaining("didn't work") as string }));
    expect(secrets.values.size).toBe(0);
  });
});
