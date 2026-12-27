import { createServer, type IncomingHttpHeaders, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { newCode, readCode } from "../src/connections/snow-credits/code.ts";
import { creditsConnection } from "../src/connections/snow-credits/index.ts";
import { MemorySecrets } from "./memory-secrets.ts";

interface Asked { url: string; headers: IncomingHttpHeaders; body: unknown }
type Answer = (asked: Asked, reply: ServerResponse) => void;
const products = [{ id: "credits-500", name: "500 Snow Study credits", pence: 500, credits: 500, extra: "" }, { id: "biology", name: "Biology", pence: 400, credits: 0, extra: "biology" }];
const json = (reply: ServerResponse, value: unknown, status = 200) => { reply.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(value)); };

let asked: Asked[], credits: number, ai: Answer[], stop: () => void, server: string, secrets: MemorySecrets;
beforeEach(async () => {
  asked = []; credits = 0; ai = []; secrets = new MemorySecrets();
  /** Answers the way docs/api.md of the credits server says. */
  const http = createServer((request, reply) => {
    let text = "";
    request.on("data", (chunk) => { text += String(chunk); }).on("end", () => {
      const now = { url: request.url!, headers: request.headers, body: text ? JSON.parse(text) as unknown : undefined };
      asked.push(now);
      if (now.url === "/v1/shop") json(reply, { live: false, perThousandWords: 80, products });
      else if (now.url === "/v1/account") json(reply, { credits, extras: [] });
      else if (now.url === "/v1/checkout") json(reply, { url: "https://checkout.stripe.com/c/pay/1" });
      else ai.shift()!(now, reply);
    });
  });
  await new Promise<void>((done) => { http.listen(0, "127.0.0.1", done); });
  server = `http://127.0.0.1:${(http.address() as AddressInfo).port}`;
  stop = () => { http.closeAllConnections(); http.close(); };
});
afterEach(() => { stop(); });

const connect = () => creditsConnection({ secrets, server, retryMs: [1, 1] });
const say = (...events: object[]): Answer => (_asked, reply) => { reply.writeHead(200, { "content-type": "text/event-stream" }); reply.end([": hello", ...events.map((event) => `data: ${JSON.stringify(event)}`), ""].join("\n\n")); };
const breakOff = (...events: object[]): Answer => (_asked, reply) => { reply.writeHead(200, { "content-type": "text/event-stream" }); reply.write(events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join(""), () => { reply.destroy(); }); };
const request = { system: "You mark.", prompt: "Mark this" };
const bought = async () => { const connection = connect(); await connection.buy!("credits-500"); credits = 500; return connection; };

describe("a code", () => {
  it("is long, never the same and easy to type", () => {
    const codes = Array.from({ length: 200 }, newCode);
    expect(new Set(codes).size).toBe(200);
    for (const code of codes) { expect(code).toMatch(/^SNOW(-[0-9A-HJKMNP-TV-Z]{4}){8}$/); expect(readCode(` ${code.toLowerCase().replaceAll("-", " ")}`)).toBe(code); }
  });
  it.each(["", "SNOW-1234", "sk-ant-api03-not-a-code", newCode().replace(/.$/, "O")])("isn't %s", (text) => { expect(() => readCode(text)).toThrow("whole credits code"); });
});

describe("buying credits", () => {
  it("shows the packs, and that payments are pretend", async () => {
    expect(await connect().info()).toMatchObject({ id: "snow-credits", setup: "credits", ready: false, detail: "No credits yet", credits: { left: 0, perThousandWords: 80, pretend: true, packs: [{ id: "credits-500", name: "500 Snow Study credits", pence: 500 }] } });
  });
  it("keeps a code before anything is paid, and the same one for the next pack", async () => {
    const connection = connect();
    await expect(connection.creditsCode!()).rejects.toMatchObject({ kind: "missing" });
    expect(await connection.buy!("credits-500")).toEqual({ url: "https://checkout.stripe.com/c/pay/1" });
    const { code } = await connection.creditsCode!();
    await connection.buy!("credits-500");
    const orders = asked.filter(({ url }) => url === "/v1/checkout");
    expect(orders.map(({ headers, body }) => [headers.authorization, body])).toEqual([[`Bearer ${code}`, { product: "credits-500" }], [`Bearer ${code}`, { product: "credits-500" }]]);
    credits = 1234.5;
    expect(await connection.info()).toMatchObject({ ready: true, detail: "1,235 credits left" });
  });
  it("takes over the credits of another computer", async () => {
    const code = newCode(), connection = connect();
    await expect(connection.connect(code)).rejects.toThrow("no credits on that code");
    credits = 20;
    await connection.connect(code.toLowerCase());
    expect(await connection.creditsCode!()).toEqual({ code });
    // The credits that are here already would be lost.
    await expect(connection.connect(newCode())).rejects.toMatchObject({ kind: "conflict" });
  });
  it("says so when the server can't be reached, and still works afterwards", async () => {
    const connection = await bought();
    expect((await connection.info()).ready).toBe(true);
    stop();
    expect(await connection.info()).toMatchObject({ ready: true, detail: expect.stringContaining("can't be reached") as string });
    await expect(connection.buy!("credits-500")).rejects.toMatchObject({ kind: "unavailable" });
  });
  it("only sends the code where nobody can read it on the way", () => { expect(() => creditsConnection({ secrets, server: "http://credits.example.org" })).toThrow("https"); });
});

describe("asking", () => {
  it("sends what the AI needs and gives its reply in the right shape", async () => {
    const provider = await (await bought()).open();
    ai = [say({ type: "end", text: '{"n":3}', units: 10 })];
    expect(await provider.generate({ ...request, material: "Notes", effort: "high", customisable: true, schema: z.object({ n: z.number() }) })).toEqual({ n: 3 });
    expect(asked.at(-1)).toMatchObject({ url: "/v1/ai", headers: { "snow-request": expect.stringMatching(/^[0-9a-f-]{36}$/) as string } });
    expect(asked.at(-1)!.body).toEqual({ ...request, material: "Notes", effort: "high", schema: { type: "object", properties: { n: { type: "number" } }, required: ["n"] } });
  });
  it("sends pictures and shows a reply as it comes", async () => {
    const provider = await (await bought()).open(), pieces: string[] = [];
    ai = [say({ type: "text", text: "Hel" }, { type: "text", text: "lo" }, { type: "end", text: "Hello", units: 1 })];
    expect(await provider.text({ ...request, images: [{ mediaType: "image/png", data: new Uint8Array([1, 2]) }], onText: (piece) => pieces.push(piece) })).toBe("Hello");
    expect(pieces).toEqual(["Hel", "lo"]);
    expect(asked.at(-1)!.body).toMatchObject({ web: false, images: [{ mediaType: "image/png", data: "AQI=" }] });
  });
  it("picks up a reply that broke off, without paying or showing anything twice", async () => {
    const provider = await (await bought()).open(), pieces: string[] = [];
    ai = [breakOff({ type: "text", text: "Hel" }), say({ type: "text", text: "Hello" }, { type: "text", text: " you" }, { type: "end", text: "Hello you", units: 1 })];
    expect(await provider.text({ ...request, onText: (piece) => pieces.push(piece) })).toBe("Hello you");
    expect(pieces.join("")).toBe("Hello you");
    const ids = asked.filter(({ url }) => url === "/v1/ai").map(({ headers }) => headers["snow-request"]);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(1);
  });
  it("gives up after a few tries", async () => {
    const provider = await (await bought()).open();
    ai = [breakOff(), breakOff(), breakOff()];
    await expect(provider.text(request)).rejects.toMatchObject({ kind: "unavailable" });
  });
  it.each([
    ["in its reply", say({ type: "problem", kind: "limit", message: "You don't have enough credits for this." })],
    ["instead of one", (_asked: Asked, reply: ServerResponse) => { json(reply, { kind: "limit", message: "You don't have enough credits for this." }, 402); }],
  ])("passes on what the server says %s, and doesn't ask again", async (_where, answer) => {
    const provider = await (await bought()).open();
    ai = [answer];
    await expect(provider.text(request)).rejects.toMatchObject({ kind: "limit", message: "You don't have enough credits for this." });
    expect(asked.filter(({ url }) => url === "/v1/ai")).toHaveLength(1);
  });
  it("says so when a reply has the wrong shape", async () => {
    const provider = await (await bought()).open();
    ai = [say({ type: "end", text: "not JSON", units: 1 })];
    await expect(provider.generate({ ...request, schema: z.object({ n: z.number() }) })).rejects.toMatchObject({ kind: "output" });
  });
});
