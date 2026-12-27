import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { claudeApiConnection } from "../src/connections/claude-api/index.ts";
import { MemorySecrets } from "./memory-secrets.ts";

const key = "sk-ant-api03-pretend_key-0123456789";
const Reply = z.object({ n: z.number().int() });
type Json = Record<string, unknown>;

/** What Anthropic would send back, one entry for each request. */
let replies: (() => Response)[], sent: { url: string; headers: Headers; body: Json }[], secrets: MemorySecrets;
beforeEach(() => { replies = []; sent = []; secrets = new MemorySecrets(); secrets.values.set("claude-api", key); });

const connection = () => claudeApiConnection({
  secrets,
  fetch: async (url, init) => {
    sent.push({ url: String(url), headers: new Headers(init?.headers), body: init?.body ? JSON.parse(String(init.body)) as Json : {} });
    return replies.shift()!();
  },
});
const failure = (status: number, type: string, more: Json = {}) => () => Response.json({ type: "error", error: { type, message: "In Anthropic's words", ...more } }, { status, headers: { "x-should-retry": "false" } });

/** A streamed reply. Each text arrives in two pieces. */
const reply = (texts: (string | { text: string; citations: Json[] })[], stop_reason = "end_turn") => () => {
  const events: Json[] = [{ type: "message_start", message: { id: "m", type: "message", role: "assistant", model: "x", content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } } }];
  texts.forEach((block, index) => {
    const { text, citations } = typeof block === "string" ? { text: block, citations: [] } : block, middle = Math.ceil(text.length / 2);
    events.push({ type: "content_block_start", index, content_block: { type: "text", text: "", citations: null } });
    for (const part of [text.slice(0, middle), text.slice(middle)]) events.push({ type: "content_block_delta", index, delta: { type: "text_delta", text: part } });
    for (const citation of citations) events.push({ type: "content_block_delta", index, delta: { type: "citations_delta", citation } });
    events.push({ type: "content_block_stop", index });
  });
  events.push({ type: "message_delta", delta: { stop_reason, stop_sequence: null }, usage: { output_tokens: 2 } }, { type: "message_stop" });
  return new Response(events.map((e) => `event: ${String(e.type)}\ndata: ${JSON.stringify(e)}\n\n`).join(""), { headers: { "content-type": "text/event-stream" } });
};
const generate = async () => (await connection().open()).generate({ system: "s", material: "notes", prompt: "p", schema: Reply });

describe("the key", () => {
  it("is saved only once Anthropic has accepted it", async () => {
    secrets.values.clear();
    expect(await connection().info()).toMatchObject({ ready: false });
    replies = [failure(401, "authentication_error"), () => Response.json({ data: [], has_more: false, first_id: null, last_id: null })];
    await expect(connection().connect(key)).rejects.toMatchObject({ kind: "auth" });
    expect(secrets.values.size).toBe(0);
    await connection().connect(`  ${key}\n`);
    expect(await connection().info()).toMatchObject({ ready: true });
    expect(sent.map((r) => [r.url, r.headers.get("authorization")])).toEqual(Array(2).fill([expect.stringMatching(/^https:\/\/api\.anthropic\.com\/v1\/models/), `Bearer ${key}`]));
    await connection().disconnect();
    expect(secrets.values.size).toBe(0);
  });
  it("is refused without a request when it can't be one, and never repeated in the error", async () => {
    for (const pasted of [undefined, "", "sk-ant", `ANTHROPIC_API_KEY="${key}"`, `${key}\n${key}`, key.replace("api03", "oat01")]) {
      const error = await connection().connect(pasted).catch((e: unknown) => e);
      expect(error).toMatchObject({ kind: "invalid" });
      expect(String(error)).not.toContain("pretend");
    }
    expect(sent).toEqual([]);
  });
  it("goes only to Anthropic, whatever other programs have left in the environment", async () => {
    vi.stubEnv("ANTHROPIC_BASE_URL", "https://elsewhere.example"); vi.stubEnv("ANTHROPIC_AUTH_TOKEN", "someone-elses");
    replies = [reply(['{"n":1}'])];
    await generate();
    vi.unstubAllEnvs();
    expect(sent[0]!.url).toMatch(/^https:\/\/api\.anthropic\.com\//);
    expect(sent[0]!.headers.get("authorization")).toBe(`Bearer ${key}`);
  });
});

describe("replies with a shape", () => {
  it("sends the material first and marked for reuse", async () => {
    replies = [reply(['{"n":4}'])];
    expect(await generate()).toEqual({ n: 4 });
    expect(sent[0]!.body).toMatchObject({
      model: "claude-opus-5-6", stream: true, system: "s", fallbacks: "default", output_config: { effort: "medium", format: { type: "json_schema" } },
      messages: [{ role: "user", content: [{ text: "notes", cache_control: { type: "ephemeral" } }, { text: "p" }] }],
    });
  });
  it("asks once more when the shape is wrong, then gives up", async () => {
    replies = [reply(['{"n":'], "schema_enforcement_failed"), reply(['{"n":5}'])];
    expect(await generate()).toEqual({ n: 5 });
    replies = [reply(['{"n":"x"}']), reply(["not json"])];
    await expect(generate()).rejects.toMatchObject({ kind: "output" });
    expect(replies).toEqual([]);
  });
  it.each([["refusal", "refused"], ["max_tokens", "output"]])("explains a reply that stopped with %s", async (stop, kind) => {
    replies = [reply(["{"], stop)];
    await expect(generate()).rejects.toMatchObject({ kind });
  });
});

it("reads long material once for requests that are sent together", async () => {
  const ai = await connection().open(), material = "Notes. ".repeat(400), waiting = Promise.withResolvers<void>();
  // The first reply takes its time to begin.
  const slow = () => { const { body, headers } = reply(['{"n":1}'])(); return new Response(new ReadableStream({ async start(out) { await waiting.promise; for await (const part of body!) out.enqueue(part); out.close(); } }), { headers }); };
  replies = [slow, reply(['{"n":2}']), reply(['{"n":3}'])];
  const all = Promise.all(["one", "two", "three"].map((prompt) => ai.generate({ system: "s", material, prompt, schema: Reply })));
  await new Promise((done) => setTimeout(done, 50));
  expect(sent).toHaveLength(1);
  waiting.resolve();
  expect(await all).toEqual([{ n: 1 }, { n: 2 }, { n: 3 }]);
});

describe("text", () => {
  it("streams as it is written", async () => {
    replies = [reply(["Hello there"])];
    const chunks: string[] = [];
    expect(await (await connection().open("claude-sonnet-5-6")).text({ system: "s", prompt: "p", onText: (c) => chunks.push(c) })).toBe("Hello there");
    expect(chunks).toEqual(["Hello ", "there"]);
    expect(sent[0]!.body).toMatchObject({ model: "claude-sonnet-5-6" });
    expect(sent[0]!.body).not.toHaveProperty("tools");
  });
  it.each([["claude-sonnet-5-6", true], ["claude-haiku-5-5", false]])("lets another model step in for %s only where Anthropic offers that", async (model, offered) => {
    replies = [reply(["Hello"])];
    await (await connection().open(model)).text({ system: "s", prompt: "p" });
    expect("fallbacks" in (sent[0]!.body as object)).toBe(offered);
  });
  it("carries on after a pause in a web search, and lists the pages that only the citations name", async () => {
    const cite = (url: string) => ({ type: "web_search_result_location", url, title: "RFC 9000", cited_text: "x", encrypted_index: "e" });
    replies = [reply(["Searching. "], "pause_turn"), reply([{ text: "A fact, https://a.example/1.", citations: [cite("https://a.example/1"), cite("https://a.example/2")] }])];
    const text = await (await connection().open()).text({ system: "s", prompt: "p", web: true });
    expect(text).toBe("Searching. A fact, https://a.example/1.\n\nPages used:\n- RFC 9000: https://a.example/2");
    expect(sent[1]!.body).toMatchObject({ tools: [{ name: "web_search" }], messages: [{ role: "user" }, { role: "assistant", content: [{ text: "Searching. " }] }] });
  });
  it("sends pictures", async () => {
    replies = [reply(["A cat"])];
    await (await connection().open()).text({ system: "s", prompt: "p", images: [{ mediaType: "image/png", data: new Uint8Array([1, 2, 3]) }] });
    expect(sent[0]!.body).toMatchObject({ messages: [{ content: [{ type: "image", source: { media_type: "image/png", data: "AQID" } }, { type: "text" }] }] });
  });
});

it.each([
  [failure(401, "authentication_error"), "auth", /didn't accept your API key/],
  [failure(402, "billing_error"), "limit", /out of credit/],
  [failure(429, "rate_limit_error"), "limit", /Wait a few minutes/],
  [failure(429, "rate_limit_error", { details: { error_code: "enforced_spend_limit_reached" } }), "limit", /monthly spending limit/],
  [failure(529, "overloaded_error"), "unavailable", /busy/],
  [failure(400, "invalid_request_error"), "invalid", /It said: In Anthropic's words/],
  [() => new Response('event: error\ndata: {"type":"error","error":{"type":"overloaded_error","message":"x"}}\n\n', { headers: { "content-type": "text/event-stream" } }), "unavailable", /busy/],
  [() => { throw new TypeError("fetch failed"); }, "unavailable", /internet connection/],
])("explains failure %#", async (response, kind, message) => {
  vi.useFakeTimers();
  replies = Array(6).fill(response) as (() => Response)[];
  const checked = expect(generate()).rejects.toMatchObject({ kind, message: expect.stringMatching(message) as string });
  await vi.runAllTimersAsync();
  await checked;
  vi.useRealTimers();
});
it("says so when there is too much material", async () => {
  replies = [failure(400, "invalid_request_error")];
  const ai = await connection().open();
  await expect(ai.generate({ system: "s", material: "x".repeat(1_000_001), prompt: "p", schema: Reply })).rejects.toThrow("more material than Claude can read");
});
