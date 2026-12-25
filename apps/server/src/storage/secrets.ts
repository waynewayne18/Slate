import { mkdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import type { Secrets } from "../connections/connection.ts";
import { errorCode, replaceFile } from "./replace-file.ts";

const Values = z.record(z.string(), z.string());

/** Keeps `Secrets` in secrets.json in the data folder. */
export class SecretsFile implements Secrets {
  private readonly path: string;
  private last: Promise<unknown> = Promise.resolve();
  constructor(private readonly data: string) { this.path = join(data, "secrets.json"); }

  async get(name: string): Promise<string | undefined> { return (await this.read())[name]; }

  /** One at a time, because each change writes the whole file. */
  set(name: string, value: string | undefined): Promise<void> {
    const change = this.last.then(async () => {
      const { [name]: _old, ...others } = await this.read();
      await mkdir(this.data, { recursive: true, mode: 0o700 });
      await replaceFile(this.path, JSON.stringify(value === undefined ? others : { ...others, [name]: value }, null, 2));
    });
    this.last = change.catch(() => undefined);
    return change;
  }

  /** A damaged file counts as empty: the student connects again. Its text is never put in an error, because it holds keys. */
  private async read(): Promise<Record<string, string>> {
    let text;
    try { text = await readFile(this.path, "utf8"); } catch (error) { if (errorCode(error) === "ENOENT") return {}; throw error; }
    try { return Values.parse(JSON.parse(text)); } catch { return {}; }
  }
}
