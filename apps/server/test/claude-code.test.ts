import { chmod, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { claudeCodeConnection } from "../src/connections/claude-code/index.ts";
import { terminalFolders } from "../src/connections/claude-code/program.ts";

/** Stands in for the `claude` program: it notes what it was given and prints what the test wants. */
const program = `#!/usr/bin/env node
const fs = require("node:fs"), { SEEN, SIGNED_IN, PRINTS } = process.env, args = process.argv.slice(2);
if (args[0] === "auth") { console.log(JSON.stringify({ loggedIn: !!SIGNED_IN, authMethod: SIGNED_IN ? "claude.ai" : "none" })); process.exit(SIGNED_IN ? 0 : 1); }
let input = "";
process.stdin.on("data", (part) => { input += part; }).on("end", () => {
  const before = fs.existsSync(SEEN) ? JSON.parse(fs.readFileSync(SEEN)) : [];
  fs.writeFileSync(SEEN, JSON.stringify([...before, { args, input: JSON.parse(input), system: fs.readFileSync("system.txt", "utf8"), folder: process.cwd(), pid: process.pid, key: process.env.ANTHROPIC_API_KEY, thrifty: process.env.FORCE_PROMPT_CACHING_5M }]));
  const prints = JSON.parse(PRINTS)[before.length];
  if (prints === "hang") setInterval(() => {}, 1000);
  else for (const line of prints) console.log(JSON.stringify(line));
});`;
interface Seen { args: string[]; input: { message: { content: { text?: string; cache_control?: object; source?: object }[] } }; system: string; folder: string; pid: number; key?: string; thrifty?: string }

let folder: string;
beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), "snow-claude-code-"));
  await writeFile(join(folder, "claude"), program);
  await chmod(join(folder, "claude"), 0o755);
  vi.stubEnv("PATH", `${folder}${delimiter}${process.env.PATH ?? ""}`);
  vi.stubEnv("SEEN", join(folder, "seen.json")); vi.stubEnv("SIGNED_IN", "1"); vi.stubEnv("ANTHROPIC_API_KEY", "would-be-billed");
});
afterEach(async () => { vi.unstubAllEnvs(); await rm(folder, { recursive: true, force: true }); });

const prints = (...runs: unknown[]) => { vi.stubEnv("PRINTS", JSON.stringify(runs)); };
const seen = async () => JSON.parse(await readFile(join(folder, "seen.json"), "utf8")) as Seen[];
const done = (value: object) => ({ type: "result", is_error: false, result: "", ...value });
const generate = async () => (await claudeCodeConnection().open()).generate({ system: "secret system", material: "notes", prompt: "p", schema: z.object({ n: z.number() }) });

describe.skipIf(process.platform === "win32")("Claude Code", () => {
  it("knows whether someone is signed in, and checks again when asked", async () => {
    vi.stubEnv("SIGNED_IN", "");
    const connection = claudeCodeConnection();
    expect(await connection.info()).toMatchObject({ ready: false, detail: expect.stringContaining("Open a terminal") as string });
    await expect(connection.open()).rejects.toMatchObject({ kind: "auth" });
    await expect(connection.connect()).rejects.toMatchObject({ kind: "auth" });
    vi.stubEnv("SIGNED_IN", "1");
    await connection.connect();
    expect(await connection.info()).toMatchObject({ ready: true, plan: { name: "Claude plan" } });
  });
  it("knows the folders that the person's terminal looks in, whatever else their shell prints", async () => {
    const shell = join(folder, "shell");
    await writeFile(shell, `#!/bin/sh\necho "Welcome back"\nPATH="$PATH:/from/a/start-up/file"\neval "$2"\necho "Goodbye"`);
    await chmod(shell, 0o755);
    expect(await terminalFolders(shell)).toEqual(expect.arrayContaining([folder, "/from/a/start-up/file"]));
    for (const missing of [join(folder, "no-such-shell"), ""]) expect(await terminalFolders(missing)).toEqual([]);
  });
  it("gives it no tools, no key and an empty folder, and keeps what is private out of its arguments", async () => {
    prints([done({ structured_output: { n: 4 } })]);
    expect(await generate()).toEqual({ n: 4 });
    const [run] = await seen();
    expect(run).toMatchObject({ system: "secret system", input: { message: { content: [{ text: "notes", cache_control: { type: "ephemeral", ttl: "5m" } }, { text: "p" }] } } });
    expect(run!.key).toBeUndefined();
    expect(run!.thrifty).toBe("1");
    expect(run!.args[run!.args.indexOf("--tools") + 1]).toBe("");
    expect(run!.args.join(" ")).not.toMatch(/secret|notes/);
    await expect(stat(run!.folder)).rejects.toThrow("ENOENT");
  });
  it("reads long material once for requests that are sent together", async () => {
    prints([{ type: "stream_event", event: { type: "message_start" } }, done({ structured_output: { n: 1 } })], [done({ structured_output: { n: 2 } })]);
    const ai = await claudeCodeConnection().open(), material = "Notes. ".repeat(400);
    // Side by side they would both be the first run, and get the same reply.
    expect(await Promise.all(["one", "two"].map((prompt) => ai.generate({ system: "s", material, prompt, schema: z.object({ n: z.number() }) })))).toEqual([{ n: 1 }, { n: 2 }]);
  });
  it("finds out once which caching mark goes with those that Claude Code sets", async () => {
    const refused = [done({ is_error: true, api_error_status: 400 })], fine = [done({ structured_output: { n: 5 } })];
    prints(refused, fine, fine);
    const ai = await claudeCodeConnection().open(), ask = () => ai.generate({ system: "s", material: "notes", prompt: "p", schema: z.object({ n: z.number() }) });
    const marks = async () => (await seen()).map((run) => (run.input.message.content[0]!.cache_control as { ttl: string } | undefined)?.ttl);
    expect([await ask(), await ask()]).toEqual([{ n: 5 }, { n: 5 }]);
    expect(await marks()).toEqual(["5m", "1h", "1h"]);
  });
  it("goes without a mark when none is accepted, and gives up when that isn't the reason", async () => {
    const refused = [done({ is_error: true, api_error_status: 400 })];
    prints(refused, refused, refused);
    await expect(generate()).rejects.toMatchObject({ kind: "unavailable" });
    expect((await seen()).map((run) => "cache_control" in run.input.message.content[0]!)).toEqual([true, true, false]);
  });
  it("streams text, and sends pictures", async () => {
    const piece = (text: string) => ({ type: "stream_event", event: { type: "content_block_delta", delta: { type: "text_delta", text } } });
    prints([{ type: "system" }, piece("Hel"), { type: "stream_event", event: { type: "message_start" } }, piece("lo ∀"), done({ result: "Hello ∀" })]);
    const chunks: string[] = [];
    const ai = await claudeCodeConnection().open();
    expect(await ai.text({ system: "s", prompt: "p", images: [{ mediaType: "image/png", data: new Uint8Array([1, 2, 3]) }], onText: (chunk) => chunks.push(chunk) })).toBe("Hello ∀");
    expect(chunks).toEqual(["Hel", "lo ∀"]);
    expect((await seen())[0]!.input.message.content[0]).toMatchObject({ source: { data: "AQID" } });
  });
  it.each([
    [[done({ is_error: true, api_error_status: 429, result: "You've hit your session limit · resets 3:45pm" })], "limit", /resets 3:45pm/],
    [[done({ is_error: true, api_error: "no_credential", result: "Not logged in · Please run /login" })], "auth", /sign in, then try again/],
    [[done({ is_error: true, api_error: "prompt_too_long" })], "invalid", /more material/],
    [[done({ is_error: true, stop_reason: "refusal" })], "refused", /declined/],
    [[{ type: "result", is_error: true, subtype: "error_during_execution", errors: ["Broken pipe"] }], "unavailable", /Broken pipe/],
    [[done({ structured_output: { n: "4" } })], "output", /couldn't be used/],
    [[done({ result: "no structure" })], "output", /couldn't be used/],
    [[], "unavailable", /claude update/],
  ])("explains problem %#", async (lines, kind, message) => {
    prints(lines);
    await expect(generate()).rejects.toMatchObject({ kind, message: expect.stringMatching(message) as string });
  });
  it("stops the program and clears up after it when Snow Study closes", async () => {
    prints("hang");
    const connection = claudeCodeConnection();
    const reply = expect((await connection.open()).text({ system: "s", prompt: "p" })).rejects.toThrow("Snow Study closed");
    const [run] = await vi.waitFor(seen, 5000);
    await connection.close!();
    await expect(stat(run!.folder)).rejects.toThrow("ENOENT");
    await reply;
    await vi.waitFor(() => { expect(() => process.kill(run!.pid, 0)).toThrow("ESRCH"); });
  });
});
