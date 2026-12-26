import { mkdir, mkdtemp, readdir, readFile, rm, stat, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DiskFiles } from "../src/storage/disk-files.ts";

const windows = process.platform === "win32";
let folder: string, outside: string, files: DiskFiles;
beforeEach(async () => {
  [folder, outside] = await Promise.all([mkdtemp(join(tmpdir(), "slate-data-")), mkdtemp(join(tmpdir(), "slate-outside-"))]);
  files = await DiskFiles.open(folder);
});
afterEach(async () => { await Promise.all([folder, outside].map((path) => rm(path, { recursive: true, force: true }))); });

describe("where files may be", () => {
  it.each(["../x", "/etc/passwd", "topics/../../x", "topics//x", "topics/.hidden", "C:/x", "a\\..\\b", "a\0b", ""])("refuses %j", async (path) => {
    await expect(files.read(path)).rejects.toThrow("isn't allowed");
    await expect(files.write(path, "x")).rejects.toThrow("isn't allowed");
    await expect(files.readBytes(path)).rejects.toThrow("isn't allowed");
    await expect(files.writeBytes(path, new Uint8Array())).rejects.toThrow("isn't allowed");
    await expect(files.remove(path)).rejects.toThrow("isn't allowed");
  });
  it.skipIf(windows)("refuses links that lead out, and follows ones that stay in", async () => {
    await writeFile(join(outside, "secret.json"), "private");
    await symlink(outside, join(folder, "topics"));
    await symlink(join(outside, "not-there-yet.jsonl"), join(folder, "log.jsonl"));
    await expect(files.read("topics/secret.json")).rejects.toThrow("leads out");
    await expect(files.write("topics/new/x.json", "x")).rejects.toThrow("leads out");
    await expect(files.append("log.jsonl", "x")).rejects.toThrow();
    expect(await readdir(outside)).toEqual(["secret.json"]);

    await files.write("real/x.json", "inside");
    await symlink(join(folder, "real"), join(folder, "alias"));
    expect(await files.read("alias/x.json")).toBe("inside");
  });
  it.skipIf(windows)("works when the data folder is itself a link, such as one to another drive", async () => {
    await symlink(outside, join(folder, "moved"));
    const moved = await DiskFiles.open(join(folder, "moved"));
    await moved.write("a/b.json", "1");
    expect(await readFile(join(outside, "a/b.json"), "utf8")).toBe("1");
  });
});

describe("reading and writing", () => {
  it("treats what isn't there as missing, even below a stray file", async () => {
    await files.write("topics/stray.txt", "x");
    expect(await files.read("topics/none.json")).toBeUndefined();
    expect(await files.read("topics/stray.txt/topic.json")).toBeUndefined();
    expect(await files.list("nowhere")).toEqual([]);
  });
  it("lists names in order, without half-written or hidden files", async () => {
    await files.write("topics/b.json", "1");
    await files.write("topics/a.json", "1");
    await files.write("topics/a.json", "2");
    await writeFile(join(folder, "topics/a.json.123.tmp"), "half");
    await writeFile(join(folder, "topics/.DS_Store"), "x");
    expect(await files.list("topics")).toEqual(["a.json", "b.json"]);
    expect(await files.read("topics/a.json")).toBe("2");
  });
  it("finds a name again however its accents were typed", async () => {
    await files.write("topics/réseaux".normalize("NFD"), "ok");
    expect(await files.read("topics/réseaux".normalize("NFC"))).toBe("ok");
    expect(await readdir(join(folder, "topics"))).toEqual(["réseaux".normalize("NFC")]);
  });
  it("keeps the last of several writes, and every one of several appends", async () => {
    const lines = Array.from({ length: 60 }, (_, i) => `${i} ${"x".repeat(5000)}\n`);
    await Promise.all([...lines.map((line) => files.append("topics/chat.jsonl", line)), ...["1", "2", "3"].map((text) => files.write("topics/x.json", text))]);
    expect(await files.read("topics/chat.jsonl")).toBe(lines.join(""));
    expect(await files.read("topics/x.json")).toBe("3");
    expect(await readdir(join(folder, "topics"))).toEqual(["chat.jsonl", "x.json"]);
  });
  it("carries on after a change that failed", async () => {
    await mkdir(join(folder, "topics/taken.json"), { recursive: true });
    await expect(files.write("topics/taken.json", "x")).rejects.toThrow();
    await files.write("topics/fine.json", "x");
    expect(await readdir(join(folder, "topics"))).toEqual(["fine.json", "taken.json"]);
  });
  it.skipIf(windows)("lets nobody else on the computer read them", async () => {
    await files.write("topics/x/topic.json", "1");
    await files.append("topics/x/chat.jsonl", "1");
    const mode = async (path: string) => (await stat(join(folder, path))).mode & 0o777;
    expect(await Promise.all(["topics", "topics/x", "topics/x/topic.json", "topics/x/chat.jsonl"].map(mode))).toEqual([0o700, 0o700, 0o600, 0o600]);
  });
});

it("moves what is removed into the trash, even twice in one second", async () => {
  for (const text of ["first", "second"]) {
    await files.write("topics/x/topic.json", text);
    await files.remove("topics/x");
  }
  await files.remove("questions/x");
  expect(await files.list("topics")).toEqual([]);
  const kept = await readdir(join(folder, "trash"));
  expect(await Promise.all(kept.map((when) => files.read(`trash/${when}/topics/x/topic.json`)))).toEqual(["first", "second"]);
});
