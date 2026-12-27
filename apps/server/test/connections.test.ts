import { mkdtemp, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { installedByNpm } from "../src/connections/copilot/program.ts";
import { createConnections } from "../src/connections/index.ts";
import { SecretsFile } from "../src/storage/secrets.ts";
import { MemorySecrets } from "./memory-secrets.ts";

let data: string, path: string;
beforeEach(async () => { data = await mkdtemp(join(tmpdir(), "snow-secrets-")); path = join(data, "secrets.json"); });
afterEach(async () => { await rm(data, { recursive: true, force: true }); });

it("offers Claude Code only to someone who switched it on", async () => {
  const connections = createConnections({ secrets: new MemorySecrets(), data, claudeCode: false });
  const ids = (await connections.list()).map((c) => c.id);
  // npm has no Copilot program for a few systems.
  expect(ids).toEqual(["chatgpt", "openrouter", ...(installedByNpm() ? ["copilot"] : []), "claude-api", "gemini", "kimi", "openai", "deepseek"]);
  // A copy that can fetch the program offers Copilot without having it.
  const fetching = createConnections({ secrets: new MemorySecrets(), data, claudeCode: false, copilotProgram: { version: "1", url: "http://127.0.0.1:1/", integrity: "" } });
  expect((await fetching.list()).map((c) => c.id)).toContain("copilot");
  await fetching.close();
  await expect(connections.open("claude-code")).rejects.toMatchObject({ kind: "missing", message: expect.stringContaining("Choose another on the Your AI page") as string });
  await connections.close();
});

it("keeps secrets between starts, in a file that only this user can read", async () => {
  const secrets = new SecretsFile(data);
  expect(await secrets.get("a")).toBeUndefined();
  await Promise.all([secrets.set("a", "1"), secrets.set("b", "2"), secrets.set("c", "3")]);
  await secrets.set("b", undefined);
  const later = new SecretsFile(data);
  expect(await Promise.all(["a", "b", "c"].map((name) => later.get(name)))).toEqual(["1", undefined, "3"]);
  expect(await readFile(path, "utf8")).not.toContain("2");
  if (process.platform !== "win32") expect((await stat(path)).mode & 0o777).toBe(0o600);
  expect(await readdir(data)).toEqual(["secrets.json"]);
});

it("starts again from nothing when the file is damaged", async () => {
  await writeFile(path, '{"a": "half of a ke');
  const secrets = new SecretsFile(data);
  expect(await secrets.get("a")).toBeUndefined();
  await secrets.set("a", "new");
  expect(await secrets.get("a")).toBe("new");
});
