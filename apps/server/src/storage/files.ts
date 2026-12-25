import { appendFile, mkdir, readFile, readdir, rename, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import { randomUUID } from "node:crypto";
import type { z } from "zod";

/** Validated JSON files under one root. Writes are atomic, and paths can't leave the root. */
export class Files {
  constructor(private readonly root: string) {}

  path(...parts: string[]): string {
    const full = resolve(this.root, join(...parts));
    if (!full.startsWith(resolve(this.root) + sep)) throw new Error("Path is outside the data folder");
    return full;
  }

  async read<T extends z.ZodType>(schema: T, ...parts: string[]): Promise<z.infer<T> | undefined> {
    const text = await this.readText(...parts);
    return text === undefined ? undefined : schema.parse(JSON.parse(text));
  }

  async readText(...parts: string[]): Promise<string | undefined> {
    try { return await readFile(this.path(...parts), "utf8"); } catch (e) { if (missing(e)) return undefined; throw e; }
  }

  write(value: unknown, ...parts: string[]): Promise<void> { return this.writeText(JSON.stringify(value, null, 2), ...parts); }

  async writeText(text: string, ...parts: string[]): Promise<void> {
    const file = this.path(...parts);
    await mkdir(dirname(file), { recursive: true });
    const temp = `${file}.${randomUUID()}.tmp`;
    await writeFile(temp, text, { mode: 0o600 });
    await rename(temp, file);
  }

  async append(value: unknown, ...parts: string[]): Promise<void> {
    const file = this.path(...parts);
    await mkdir(dirname(file), { recursive: true });
    await appendFile(file, JSON.stringify(value) + "\n", { mode: 0o600 });
  }

  async readLines<T extends z.ZodType>(schema: T, ...parts: string[]): Promise<z.infer<T>[]> {
    return ((await this.readText(...parts)) ?? "").split("\n").filter(Boolean).map((line) => schema.parse(JSON.parse(line)));
  }

  async list(...parts: string[]): Promise<string[]> {
    try { return (await readdir(this.path(...parts))).filter((n) => !n.startsWith(".") && !n.endsWith(".tmp")).sort(); } catch (e) { if (missing(e)) return []; throw e; }
  }
}

const missing = (e: unknown) => (e as NodeJS.ErrnoException).code === "ENOENT";
