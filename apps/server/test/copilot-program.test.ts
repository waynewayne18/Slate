import { randomBytes } from "node:crypto";
import { mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { CopilotProgram } from "../src/connections/copilot/program.ts";
import { serveProgram } from "./program-package.ts";

const NAME = process.platform === "win32" ? "copilot-runtime.exe" : "copilot-runtime";
/** Large enough to arrive in many pieces, and of a size that doesn't fill its last block. */
const files = { [NAME]: Buffer.from("program"), "runtime.node": randomBytes(3_000_001) };
let place: string, folder: string, npm: Awaited<ReturnType<typeof serveProgram>> | undefined;
beforeEach(async () => { place = await mkdtemp(join(tmpdir(), "snow-program-")); folder = join(place, "copilot-program"); });
afterEach(async () => { npm?.close(); await rm(place, { recursive: true, force: true }); });

const serve = async (...options: Parameters<typeof serveProgram>) => { npm = await serveProgram(...options); return new CopilotProgram(folder, npm.source, null); };

it("keeps the two files it needs, exactly as they were, and drops an older version", async () => {
  const program = await serve(files);
  await mkdir(join(folder, "1.0.0"), { recursive: true });
  expect([program.available, program.path, program.share]).toEqual([true, undefined, undefined]);
  await Promise.all([program.get(), program.get()]);
  expect(npm!.asked()).toBe(1);
  expect([basename(program.path!), program.share]).toEqual([NAME, undefined]);
  expect((await readdir(dirname(program.path!))).toSorted()).toEqual(Object.keys(files).toSorted());
  for (const [name, content] of Object.entries(files)) expect(content.equals(await readFile(join(folder, "2.0.0", name)))).toBe(true);
  if (process.platform !== "win32") expect((await stat(program.path!)).mode & 0o111).toBe(0o111);
  expect([await readdir(folder), await readdir(place)]).toEqual([["2.0.0"], ["copilot-program"]]);
  await program.get();
  expect(npm!.asked()).toBe(1);
  await program.remove();
  expect([program.path, await readdir(place)]).toEqual([undefined, []]);
});

it("keeps nothing that isn't the file it expects, and says what to do", async () => {
  const attempts: [Parameters<typeof serveProgram>[1], string][] = [
    [(body) => Buffer.concat([body.subarray(0, -1), Buffer.from("x")]), "didn't arrive in one piece"], [() => Buffer.from("a page that says you must sign in to the wifi".padEnd(100)), "didn't arrive in one piece"], [() => "nothing", "connected to wifi"],
  ];
  for (const [answer, words] of attempts) {
    const program = await serve(files, answer);
    await expect(program.get()).rejects.toMatchObject({ kind: "unavailable", message: expect.stringContaining(words) as string });
    expect([program.path, program.share, await readdir(folder)]).toEqual([undefined, undefined, []]);
    npm!.close();
  }
  // Another archive with a fingerprint of its own, but without the program in it.
  await expect((await serve({ "runtime.node": Buffer.from("x") })).get()).rejects.toMatchObject({ message: expect.stringContaining("one piece") as string });
});

it("shows how far it is, and leaves nothing behind when it is stopped", async () => {
  const program = await serve(files, () => "half"), getting = program.get().catch((error: Error) => error.message);
  await vi.waitFor(() => expect(program.share).toBeCloseTo(0.5, 1));
  await program.stop();
  expect(await getting).toContain("was stopped");
  expect([program.share, await readdir(folder)]).toEqual([undefined, []]);
});

it("leaves the copy from npm alone, and has nothing to offer where GitHub makes no program", async () => {
  const path = join(place, "npm");
  await writeFile(path, "");
  const program = new CopilotProgram(folder, undefined, path);
  await program.get();
  await program.remove();
  expect([program.available, program.path, await readdir(place)]).toEqual([true, path, ["npm"]]);
});
