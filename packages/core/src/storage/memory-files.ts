import type { Files } from "../ports.ts";

/** Files kept in memory, for tests and for the preview that runs in a browser. */
export class MemoryFiles implements Files {
  private readonly texts = new Map<string, string>();
  private readonly bytes = new Map<string, Uint8Array>();

  async read(path: string) { return this.texts.get(path); }
  async write(path: string, text: string) { this.texts.set(path, text); }
  async append(path: string, text: string) { this.texts.set(path, (this.texts.get(path) ?? "") + text); }
  async readBytes(path: string) { return this.bytes.get(path); }
  async writeBytes(path: string, data: Uint8Array) { this.bytes.set(path, data.slice()); }
  async list(folder: string) {
    const names = [...this.texts.keys(), ...this.bytes.keys()].filter((path) => path.startsWith(`${folder}/`)).map((path) => path.slice(folder.length + 1).split("/")[0]!);
    return [...new Set(names)].sort();
  }
  async remove(folder: string) {
    for (const kept of [this.texts, this.bytes]) for (const path of kept.keys()) if (path.startsWith(`${folder}/`)) kept.delete(path);
  }
}
