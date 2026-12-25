import type { z } from "zod";
import type { Files } from "../ports.ts";

/** Values checked against their schema on the way in, on top of plain text files. */
export class JsonFiles {
  constructor(private readonly files: Files) {}

  async get<T extends z.ZodType>(schema: T, path: string): Promise<z.infer<T> | undefined> {
    const text = await this.files.read(path);
    return text === undefined ? undefined : schema.parse(JSON.parse(text));
  }
  put(path: string, value: unknown): Promise<void> { return this.files.write(path, JSON.stringify(value, null, 2)); }

  /** Every JSON file directly inside a folder. */
  async all<T extends z.ZodType>(schema: T, folder: string): Promise<z.infer<T>[]> {
    const found = await Promise.all((await this.files.list(folder)).map((name) => this.get(schema, `${folder}/${name}`)));
    return found.filter((value) => value !== undefined);
  }

  /** One value per line, so adding one can't damage the earlier ones. */
  async lines<T extends z.ZodType>(schema: T, path: string): Promise<z.infer<T>[]> {
    return ((await this.files.read(path)) ?? "").split("\n").filter(Boolean).map((line) => schema.parse(JSON.parse(line)));
  }
  addLine(path: string, value: unknown): Promise<void> { return this.files.append(path, `${JSON.stringify(value)}\n`); }
}
