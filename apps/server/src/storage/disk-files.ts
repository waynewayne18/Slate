import { constants } from "node:fs";
import { lstat, mkdir, open, readdir, readFile, realpath } from "node:fs/promises";
import { dirname, join, relative, sep } from "node:path";
import type { Files } from "@slate/core";
import { errorCode, isTemp, move, replaceFile } from "./replace-file.ts";

/** Starts with a letter or number of any alphabet, so "..", an absolute path, a hidden file and a NUL are all refused. */
const NAME = /^[\p{L}\p{M}\p{N}][\p{L}\p{M}\p{N}._-]*$/u;
const OWN_FOLDER = { recursive: true, mode: 0o700 };

/** Keeps `Files` in a folder on this computer that only this user can read. */
export class DiskFiles implements Files {
  /** Changes run one after another, so they land in the order they were asked for. */
  private last: Promise<unknown> = Promise.resolve();
  private constructor(private readonly root: string) {}

  /** Makes the folder if it isn't there yet. */
  static async open(folder: string): Promise<DiskFiles> {
    await mkdir(folder, OWN_FOLDER);
    return new DiskFiles(await realpath(folder));
  }

  async read(path: string): Promise<string | undefined> {
    return unlessMissing(readFile(await this.locate(path), "utf8"));
  }

  async list(folder: string): Promise<string[]> {
    const names = (await unlessMissing(readdir(await this.locate(folder)))) ?? [];
    // A Mac can hand back accented names in pieces.
    return names.map((name) => name.normalize("NFC")).filter((name) => NAME.test(name) && !isTemp(name)).sort();
  }

  async readBytes(path: string): Promise<Uint8Array | undefined> {
    return unlessMissing(readFile(await this.locate(path)));
  }

  write(path: string, text: string): Promise<void> { return this.replace(path, text); }
  writeBytes(path: string, data: Uint8Array): Promise<void> { return this.replace(path, data); }
  private replace(path: string, content: string | Uint8Array): Promise<void> {
    return this.inTurn(async () => {
      const file = await this.locate(path);
      await mkdir(dirname(file), OWN_FOLDER);
      await replaceFile(file, content);
    });
  }

  append(path: string, text: string): Promise<void> {
    return this.inTurn(async () => {
      const full = await this.locate(path);
      await mkdir(dirname(full), OWN_FOLDER);
      const file = await open(full, constants.O_APPEND | constants.O_CREAT | constants.O_WRONLY | constants.O_NOFOLLOW, 0o600);
      try {
        const { size } = await file.stat();
        // A full disk can stop it part way, and half a line would spoil the rest of the file.
        try { await file.appendFile(text); await file.sync(); } catch (error) { await file.truncate(size); throw error; }
      } finally { await file.close(); }
    });
  }

  /** Moves the folder into trash/ in the data folder, so that a mistake can be undone by hand. */
  remove(folder: string): Promise<void> {
    return this.inTurn(async () => {
      const from = await this.locate(folder);
      if (!(await exists(from))) return;
      const when = new Date().toISOString().slice(0, 19).replaceAll(":", "-");
      const target = (n: number) => join(this.root, "trash", n === 1 ? when : `${when}-${n}`, relative(this.root, from));
      let n = 1;
      while (await exists(target(n))) n++;
      await mkdir(dirname(target(n)), OWN_FOLDER);
      await move(from, target(n));
    });
  }

  /** Resolves once every change asked for so far has finished. */
  async settled(): Promise<void> { await this.last; }

  private inTurn(change: () => Promise<void>): Promise<void> {
    const done = this.last.then(change);
    this.last = done.catch(() => undefined);
    return done;
  }

  /** The full path, once it is certain that it is inside the data folder, even if part of it is a link. */
  private async locate(path: string): Promise<string> {
    const names = path.normalize("NFC").split("/");
    if (!names.every((name) => NAME.test(name))) throw new Error("That path isn't allowed in the data folder.");
    const full = join(this.root, ...names);
    for (let part = full; part !== this.root; part = dirname(part)) {
      const real = await unlessMissing(realpath(part));
      if (real === undefined) continue;
      if (!real.startsWith(this.root + sep)) throw new Error("A link in the data folder leads out of it.");
      break;
    }
    return full;
  }
}

/** ENOTDIR is a path that goes through a file as if it were a folder. */
const unlessMissing = <T>(work: Promise<T>): Promise<T | undefined> => work.catch((error: unknown) => {
  if (["ENOENT", "ENOTDIR"].includes(errorCode(error) ?? "")) return undefined;
  throw error;
});
const exists = async (path: string) => (await unlessMissing(lstat(path))) !== undefined;
