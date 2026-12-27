import { request } from "node:http";
import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { defaultSettings, SlateError, type Api, type AskEvents } from "@slate/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/http/app.ts";
import { startServer } from "../src/start.ts";

let web: string, app: ReturnType<typeof createApp>, slate: { [K in keyof Api]?: Api[K] };
beforeEach(async () => {
  web = await mkdtemp(join(tmpdir(), "slate-web-"));
  await mkdir(join(web, "assets"));
  await Promise.all([["index.html", '<html data-theme="dark" data-colors="pink-blue">'], ["assets/index-abc.js", "1"], [".env", "secret"]].map(([name, text]) => writeFile(join(web, name!), text!)));
  slate = { settings: async () => defaultSettings, topics: async () => [], createTopic: async (name) => ({ id: "x", name, createdAt: "" }) };
  app = createApp(slate as Api, web);
});
afterEach(async () => { await app.close(); await rm(web, { recursive: true, force: true }); });

const json = { "content-type": "application/json" };
const create = (headers: Record<string, string>, payload = '{"name":"A"}') => app.inject({ method: "POST", url: "/api/topics", headers: { host: "127.0.0.1:4310", ...headers }, payload });

describe("who may call Slate", () => {
  it.each(["localhost:4310", "127.0.0.1:4310", "localhost"])("answers at %s", async (host) => {
    expect((await create({ host, origin: `http://${host}`, ...json })).statusCode).toBe(200);
  });
  it.each(["evil.example", "evil.example:4310", "127.0.0.1.evil.example", "localhost.evil.example:4310", "127.0.0.1@evil.example", "0.0.0.0:4310"])("refuses a page that reached it as %j", async (host) => {
    for (const url of ["/api/topics", "/"]) expect((await app.inject({ url, headers: { host } })).statusCode).toBe(403);
  });
  it.each(["https://evil.example", "http://localhost.evil.example", "null", ""])("refuses a request from a page at %j", async (origin) => {
    expect((await create({ origin, ...json })).statusCode).toBe(403);
  });
  it("answers only those who know the key, when it has one", async () => {
    const locked = createApp(slate as Api, web, "secret");
    const status = async (url: string, headers = {}) => (await locked.inject({ url, headers })).statusCode;
    for (const url of ["/", "/assets/index-abc.js", "/api/topics"]) expect([await status(url), await status(url, { "x-slate-key": "guess" }), await status(url, { "x-slate-key": "secret" })]).toEqual([403, 403, 200]);
    await locked.close();
  });
  it("refuses what a browser would send to another site without asking first", async () => {
    for (const type of ["text/plain", "application/x-www-form-urlencoded", "multipart/form-data; boundary=x", "text/plain; application/json"]) expect((await create({ "content-type": type })).statusCode).toBe(415);
    expect((await app.inject({ method: "POST", url: "/api/topics" })).statusCode).toBe(415);
    const preflight = await app.inject({ method: "OPTIONS", url: "/api/topics", headers: { origin: "http://localhost:9999", "access-control-request-method": "POST" } });
    expect(Object.keys(preflight.headers).filter((name) => name.startsWith("access-control"))).toEqual([]);
  });
});

describe("what it answers", () => {
  it("serves the screens, and nothing hidden or outside their folder", async () => {
    const page = await app.inject("/"), script = await app.inject("/assets/index-abc.js");
    expect([page.statusCode, page.headers["content-type"], page.headers["cache-control"]]).toEqual([200, "text/html; charset=utf-8", "no-cache"]);
    expect([script.statusCode, script.headers["cache-control"]]).toEqual([200, "public, max-age=31536000, immutable"]);
    for (const path of ["/.env", "/../package.json", "/%2e%2e/%2e%2e/etc/passwd", "/nothing.js"]) expect((await app.inject(path)).statusCode).toBe(404);
  });
  it("opens the page in the student's own theme and colours, and still opens it when the settings can't be read", async () => {
    slate.settings = async () => ({ ...defaultSettings, theme: "light", colors: "mint-indigo" });
    expect((await app.inject("/")).body).toBe('<html data-theme="light" data-colors="mint-indigo">');
    slate.settings = async () => { throw new SlateError("The settings can't be read.", "unavailable"); };
    expect((await app.inject("/")).body).toBe('<html data-theme="dark" data-colors="pink-blue">');
  });
  it("lets a page load nothing from outside except pictures from Wikimedia", async () => {
    const { headers } = await app.inject("/"), rules = String(headers["content-security-policy"]);
    expect(rules).toContain("default-src 'none'");
    expect(rules.match(/https?:\/\/\S+/g)).toEqual(["https://upload.wikimedia.org;"]);
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect((await app.inject("/api/topics")).headers["cache-control"]).toBe("no-store");
  });
  it("gives each kind of failure its own status, and keeps the message", async () => {
    const statuses = { invalid: 400, auth: 401, missing: 404, conflict: 409, refused: 422, limit: 429, output: 502, unavailable: 503 } as const;
    for (const [kind, status] of Object.entries(statuses)) {
      slate.topics = async () => { throw new SlateError("Do this next.", kind as keyof typeof statuses); };
      const reply = await app.inject("/api/topics");
      expect([reply.statusCode, reply.json()]).toEqual([status, { message: "Do this next.", kind }]);
    }
  });
  it("doesn't describe a bug to the student, or put study material in the log", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    slate.topics = async () => { throw new TypeError("x is undefined"); };
    expect([(await app.inject("/api/topics")).statusCode, (await app.inject("/api/topics")).json()]).toEqual([500, { message: "Something went wrong." }]);
    expect(log.mock.calls[0]![0]).toMatch(/x is undefined\n.*http\.test\.ts/s);
    slate.topics = async () => JSON.parse("my private notes") as never;
    await app.inject("/api/topics");
    expect(log.mock.lastCall![0]).toMatch(/^SyntaxError\n\s+at /);
    expect(log.mock.lastCall![0]).not.toContain("private");
    log.mockRestore();
  });
  it("refuses requests that make no sense", async () => {
    const wrong = "Slate didn't understand that. Reload the page, then try again.";
    expect((await create(json, "{oops")).json()).toEqual({ message: wrong, kind: "invalid" });
    expect((await create(json, "{}")).json()).toEqual({ message: wrong, kind: "invalid" });
    expect((await create(json, '{"name":" "}')).json()).toEqual({ message: "Give the topic a name.", kind: "invalid" });
    for (const id of ["..", "%2e%2e%2fsettings", "a%2fb", "a.b", "a%00"]) expect((await app.inject(`/api/topics/${id}/cards`)).statusCode).toBeGreaterThanOrEqual(400);
    const big = await app.inject({ method: "POST", url: "/api/topics/x/files?name=a.pdf", headers: { "content-type": "application/octet-stream", "content-length": String(60 * 1024 ** 2) } });
    expect([big.statusCode, big.json()]).toEqual([413, { message: "That's too big. Slate takes up to 50 MB at a time.", kind: "invalid" }]);
  });
});

describe("a slow reply", () => {
  it("shows signs of life, for browsers that give up on silence", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    slate.ask = async () => { vi.advanceTimersByTime(25_000); return "Done"; };
    const reply = await app.inject({ method: "POST", url: "/api/topics/x/chat", headers: json, payload: '{"text":"Why?"}' });
    vi.useRealTimers();
    expect(reply.body).toBe('\n\n{"done":"Done"}\n');
  });
  it.each(["before anything came", "half way"])("is finished and kept if the page is closed %s, without a word", async (when) => {
    const log = vi.spyOn(console, "error");
    let finish = () => {}, asked = () => {}, finished = false;
    const waiting = new Promise<void>((done) => { asked = done; });
    slate.ask = async (_topic: string, _text: string, { onText }: AskEvents = {}) => {
      if (when === "half way") onText?.("Hello ");
      asked();
      await new Promise<void>((done) => { finish = done; });
      onText?.("there");
      finished = true;
      return "Hello there";
    };
    await app.listen({ host: "127.0.0.1", port: 0 });
    const { port } = app.server.address() as AddressInfo;
    const page = request({ host: "127.0.0.1", port, path: "/api/topics/x/chat", method: "POST", headers: json });
    const begun = when === "half way" ? new Promise((done) => page.on("response", (reply) => reply.once("data", done))) : waiting;
    page.on("error", () => undefined).end('{"text":"Why?"}');
    await begun;
    await new Promise((done) => page.on("close", done).destroy());
    await new Promise((done) => setTimeout(done, 50));
    finish();
    await vi.waitFor(() => expect(finished).toBe(true));
    expect((await fetch(`http://127.0.0.1:${port}/api/topics`)).status).toBe(200);
    expect(log).not.toHaveBeenCalled();
    log.mockRestore();
  });
});

it("leaves nothing running when its port is taken", async () => {
  await app.listen({ host: "127.0.0.1", port: 0 });
  const { port } = app.server.address() as AddressInfo;
  await expect(startServer({ data: join(web, "data"), web, version: "0.1.0", port })).rejects.toMatchObject({ code: "EADDRINUSE" });
  expect(await readdir(join(web, "data"))).toEqual([]);
});
