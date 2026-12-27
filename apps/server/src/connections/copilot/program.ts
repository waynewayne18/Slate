import { createHash } from "node:crypto";
import { createWriteStream, existsSync } from "node:fs";
import { chmod, mkdir, readdir, rename, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream } from "node:stream/web";
import { createGunzip } from "node:zlib";
import { SnowError } from "@snow/shared";
import { unpack } from "./unpack.ts";

/** Where GitHub's own package for this computer is, and the fingerprint it must have. The desktop app's scripts/copilot.ts reads both from package-lock.json. */
export interface ProgramPackage { version: string; url: string; integrity: string }

const SYSTEM = `${process.platform}-${process.arch}`, PROGRAM = process.platform === "win32" ? "copilot-runtime.exe" : "copilot-runtime";
/** The package holds more, which Snow Study has no use for. */
const FILES = [PROGRAM, "runtime.node"];
/** A download that stands still for this long has failed. */
const STILL_MS = 30_000;

/** The one that npm installed, for whoever runs Snow Study from its source. */
export function installedByNpm(): string | null {
  try {
    const path = join(dirname(createRequire(import.meta.url).resolve(`@microsoft/copilot-sdk-${SYSTEM}/package.json`)), "prebuilds", SYSTEM, PROGRAM);
    return existsSync(path) ? path : null;
  } catch { return null; /* npm hasn't installed it, or GitHub doesn't make one for this system */ }
}

/**
 * GitHub's Copilot runtime, a program that Snow Study starts and talks to through GitHub's SDK.
 * It is large, so the desktop app fetches it when a student chooses Copilot. It comes from npm, which GitHub runs, and is only kept if it is exactly the file that this version of Snow Study was made with.
 */
export class CopilotProgram {
  private fetching: { done: Promise<void>; stop: AbortController; share: number } | undefined;
  constructor(private readonly folder: string, private readonly source: ProgramPackage | undefined, private readonly npm: string | null) {}

  /** Whether this computer can have it at all. */
  get available(): boolean { return Boolean(this.npm ?? this.source); }
  /** The full path of the program, once it is here. */
  get path(): string | undefined {
    if (this.npm) return this.npm;
    const path = this.source && join(this.folder, this.source.version, PROGRAM);
    return path && existsSync(path) ? path : undefined;
  }
  /** How much of it has arrived, from 0 to 1, while it is being fetched. */
  get share(): number | undefined { return this.fetching?.share; }

  /** Brings it here, unless it already is. A second call waits for the same download. */
  async get(): Promise<void> {
    if (this.path) return;
    if (!this.fetching) {
      const stop = new AbortController(), fetching = { stop, share: 0, done: Promise.resolve() };
      fetching.done = this.download(stop, (share) => { fetching.share = share; }).finally(() => { this.fetching = undefined; });
      this.fetching = fetching;
    }
    await this.fetching.done;
  }

  /** Gives up a download, if there is one. */
  async stop(): Promise<void> {
    const { fetching } = this;
    fetching?.stop.abort(stopped());
    await fetching?.done.catch(() => undefined);
  }

  /** Makes the space free again. The one from npm isn't Snow Study's to delete. */
  async remove(): Promise<void> {
    await this.stop();
    if (this.npm) return;
    // Windows can hold on to a file for a moment after the program that used it has ended.
    await rm(this.folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }

  private async download(stop: AbortController, tell: (share: number) => void): Promise<void> {
    const { source, folder } = this;
    if (!source) throw new SnowError("GitHub has no Copilot program for this computer.", "unavailable");
    // Under another name until all of it is there and checked.
    const target = join(folder, source.version), part = `${target}.part`, hash = createHash("sha512");
    const still = setTimeout(() => stop.abort(unreachable()), STILL_MS);
    try {
      await rm(part, { recursive: true, force: true });
      await mkdir(part, { recursive: true });
      const reply = await fetch(source.url, { signal: stop.signal });
      if (!reply.ok || !reply.body) throw unreachable();
      const size = Number(reply.headers.get("content-length")) || Infinity;
      let arrived = 0;
      const watch = new Transform({ transform(chunk: Buffer, _, next) {
        still.refresh();
        hash.update(chunk);
        tell(Math.min(1, (arrived += chunk.length) / size));
        next(null, chunk);
      } });
      const places = new Map(FILES.map((file) => [`package/prebuilds/${SYSTEM}/${file}`, () => createWriteStream(join(part, file))]));
      await pipeline(Readable.fromWeb(reply.body as ReadableStream), watch, createGunzip(), (chunks: AsyncIterable<Buffer>) => unpack(chunks, places), { signal: stop.signal });
      if (`sha512-${hash.digest("base64")}` !== source.integrity || !FILES.every((file) => existsSync(join(part, file)))) throw damaged();
      await chmod(join(part, PROGRAM), 0o755);
      await rename(part, target);
      // One from an earlier version of Snow Study is of no use any more.
      for (const name of await readdir(folder)) if (name !== source.version) await rm(join(folder, name), { recursive: true, force: true }).catch(() => undefined);
    } catch (error) {
      await rm(part, { recursive: true, force: true }).catch(() => undefined);
      throw toError(error, stop.signal);
    } finally { clearTimeout(still); }
  }
}

const stopped = () => new SnowError("The download was stopped so nothing was connected.", "auth");
const unreachable = () => new SnowError("GitHub's Copilot program couldn't be downloaded. Check that you're connected to wifi, then try again.", "unavailable");
const damaged = () => new SnowError("GitHub's Copilot program didn't arrive in one piece so Snow Study deleted it. Try again.", "unavailable");

function toError(error: unknown, { aborted, reason }: AbortSignal): SnowError {
  if (aborted && reason instanceof SnowError) return reason;
  if (error instanceof SnowError) return error;
  const { code } = error as NodeJS.ErrnoException;
  if (code === "ENOSPC") return new SnowError("There isn't enough space on this computer for GitHub's Copilot program. It needs about 300 MB.", "unavailable");
  if (code?.startsWith("Z_")) return damaged();
  return unreachable();
}
