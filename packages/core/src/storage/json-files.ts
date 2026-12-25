import type { z } from "zod";
import { InOrder } from "../in-order.ts";
import type { Files } from "../ports.ts";

/** Values checked against their schema on the way in, on top of plain text files. */
export class JsonFiles {
  private readonly changes = new InOrder();
  constructor(private readonly files: Files) {}

  async get<T extends z.ZodType>(schema: T, path: string): Promise<z.infer<T> | undefined> {
    const text = await this.files.read(path);
    return text === undefined ? undefined : schema.parse(JSON.parse(text));
  }
  put(path: string, value: unknown): Promise<void> { return this.files.write(path, JSON.stringify(value, null, 2)); }
  /** Makes a new version from what is there. Anything that is read, changed and saved again goes through here, or two changes at once would lose one. */
  change<T extends z.ZodType, New extends z.infer<T>>(schema: T, path: string, work: (old: z.infer<T> | undefined) => New): Promise<New> {
    return this.changes.run(path, async () => {
      const value = work(await this.get(schema, path));
      await this.put(path, value);
      return value;
    });
  }

  /** Every JSON file directly inside a folder. */
  async all<T extends z.ZodType>(schema: T, folder: string): Promise<z.infer<T>[]> {
    const found = await Promise.all((await this.files.list(folder)).map((name) => this.get(schema, `${folder}/${name}`)));
    return found.filter((value) => value !== undefined);
  }

  /** One value per line, so adding one can't damage the earlier ones. A line that was cut short, say by a power cut, is left out. */
  async lines<T extends z.ZodType>(schema: T, path: string): Promise<z.infer<T>[]> {
    return ((await this.files.read(path)) ?? "").split("\n").map(parse).filter((value) => value !== undefined).map((value) => schema.parse(value));
  }
  /** Starts with a line break too, to stay clear of a line that was cut short. */
  addLine(path: string, value: unknown): Promise<void> { return this.files.append(path, `\n${JSON.stringify(value)}\n`); }
}

function parse(line: string): unknown {
  try { return JSON.parse(line); } catch { return undefined; }
}
