import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { manifest } from "../scripts/store-manifest.ts";
import { bringWork, familyName, STORE } from "../src/store.ts";
import { userFolder } from "../src/user-folder.ts";

let folder: string;
beforeEach(async () => { folder = await mkdtemp(join(tmpdir(), "snow-store-")); });
afterEach(() => rm(folder, { recursive: true }));

it("names an app's folder the way Windows does", () => {
  expect(familyName({ name: "Microsoft.WindowsCalculator", publisher: "CN=Microsoft Corporation, O=Microsoft Corporation, L=Redmond, S=Washington, C=US" })).toBe("Microsoft.WindowsCalculator_8wekyb3d8bbwe");
});

it("brings along the work of an earlier copy once, and never over newer work", async () => {
  const from = join(folder, "old"), to = join(folder, "new"), read = () => readFile(join(to, "topics", "a.json"), "utf8");
  await bringWork(from, to);
  await mkdir(join(from, "topics"), { recursive: true });
  await writeFile(join(from, "topics", "a.json"), "first");
  await bringWork(from, to);
  expect(await read()).toBe("first");
  await writeFile(join(from, "topics", "a.json"), "second");
  await bringWork(from, to);
  expect(await read()).toBe("first");
});

it("tells the Store what it wants to know, with a last number of 0", () => {
  const text = manifest("1.8.0");
  for (const value of [STORE.name, STORE.publisher, STORE.publisherName, STORE.title, 'Version="1.8.0.0"']) expect(text).toContain(value);
  expect(() => manifest("0.9.0")).toThrow("can't start with 0");
});

it("stays with the folder from when it was called Slate, unless there is work in the new one", async () => {
  const usual = join(folder, "Snow Study"), earlier = join(folder, "Slate"), found = () => userFolder(usual, folder);
  expect(found()).toBe(usual);
  // Another program can have a folder of that name.
  await mkdir(earlier);
  expect(found()).toBe(usual);
  await mkdir(join(earlier, "data"));
  expect(found()).toBe(earlier);
  await mkdir(join(usual, "data"), { recursive: true });
  expect(found()).toBe(usual);
});
