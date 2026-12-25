import type { Files } from "../ports.ts";

/** Files kept in memory, for tests and for the preview that runs in a browser. */
export class MemoryFiles implements Files {
  private readonly texts = new Map<string, string>();

  async read(path: string) { return this.texts.get(path); }
  async write(path: string, text: string) { this.texts.set(path, text); }
  async append(path: string, text: string) { this.texts.set(path, (this.texts.get(path) ?? "") + text); }
  async list(folder: string) {
    const names = [...this.texts.keys()].filter((path) => path.startsWith(`${folder}/`)).map((path) => path.slice(folder.length + 1).split("/")[0]!);
    return [...new Set(names)].sort();
  }
  async remove(folder: string) {
    for (const path of this.texts.keys()) if (path.startsWith(`${folder}/`)) this.texts.delete(path);
  }
}
