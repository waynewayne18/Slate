import { createPackage } from "@electron/asar";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { checkContents } from "../scripts/check-contents.ts";
import { repository } from "../scripts/paths.ts";

let root: string;
beforeEach(async () => { root = await mkdtemp(join(tmpdir(), "snow-contents-")); });
afterEach(async () => { vi.unstubAllEnvs(); await rm(root, { recursive: true }); });

/** Makes a small app like the packaged one and checks it. `inside` goes into app.asar, `beside` next to it. */
async function check({ inside = {}, beside = {}, claudeCode = false }: { inside?: Record<string, string>; beside?: Record<string, string>; claudeCode?: boolean }): Promise<void> {
  const app = join(root, "app"), folder = join(root, "Snow Study");
  const write = async (path: string, text: string) => { await mkdir(dirname(path), { recursive: true }); await writeFile(path, text); };
  for (const [name, text] of Object.entries({ "main.js": "start()", "server-process.js": "serve()", ...inside })) await write(join(app, name), text);
  for (const [name, text] of Object.entries({ "README.txt": "Snow Study", ...beside })) await write(join(folder, name), text);
  await mkdir(join(folder, "resources"), { recursive: true });
  await createPackage(app, join(folder, "resources/app.asar"));
  await checkContents(folder, claudeCode);
}

test("lets a clean app through, with an example of a key on its screens", async () => {
  await expect(check({ inside: { "web/assets/index.js": 'placeholder: "sk-ant-..."' } })).resolves.toBeUndefined();
});

describe("refuses", () => {
  test.each([
    ["study material", { beside: { "data/topics/maths/sources.json": "[]" } }],
    ["a saved key", { inside: { "secrets.json": "{}" } }],
    ["settings with passwords", { inside: { ".env.local": "A=b" } }],
    ["source code", { inside: { "src/main.ts": "start()" } }],
    ["a source map", { inside: { "main.js.map": "{}" } }],
    ["a pointer to a source map", { inside: { "main.js": "start()\n//# sourceMappingURL=data:application/json;base64,e30=" } }],
    ["an Anthropic key", { inside: { "main.js": `key = "sk-ant-api03-${"a1B2".repeat(10)}"` } }],
    ["a GitHub token", { beside: { "README.txt": `ghp_${"a1B2".repeat(9)}` } }],
    ["a folder of the computer that built it", { inside: { "main.js": `open("${join(repository, "notes").replaceAll("\\", "\\\\")}")` } }],
    ["the Claude Code connection", { inside: { "server-process.js": 'name: "Claude Code"' } }],
  ])("%s", async (_what, contents) => { await expect(check(contents)).rejects.toThrow("This must not be passed on"); });

  test("a secret of the computer that built it, without repeating it", async () => {
    vi.stubEnv("RELEASE_TOKEN", "correct-horse-battery");
    const problem = await check({ inside: { "main.js": 'token = "correct-horse-battery"' } }).catch((error: Error) => error.message);
    expect(problem).toContain("RELEASE_TOKEN");
    expect(problem).not.toContain("correct-horse");
  });
});

test("lets the Claude Code connection into a personal copy only", async () => {
  await expect(check({ inside: { "server-process.js": 'name: "Claude Code"' }, claudeCode: true })).resolves.toBeUndefined();
});
