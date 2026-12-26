import { z } from "zod";
import { Folder, SlateError } from "@slate/shared";
import { uniqueId } from "../names.ts";
import type { Files } from "../ports.ts";
import { JsonFiles } from "./json-files.ts";
import { byName } from "./topic-store.ts";

const PATH = "folders.json", Folders = z.array(Folder);

/** The folders that topics can be in. Each topic says which one it is in, so an empty folder is still here. */
export class FolderStore {
  private readonly json: JsonFiles;
  constructor(files: Files) { this.json = new JsonFiles(files); }

  async all(): Promise<Folder[]> { return ((await this.json.get(Folders, PATH)) ?? []).sort((a, b) => a.name.localeCompare(b.name)); }
  async create(name: string): Promise<Folder> {
    let made: Folder;
    await this.json.change(Folders, PATH, (old = []) => {
      refuseSecond(old, name);
      made = { id: uniqueId(name, new Set(old.map((f) => f.id))), name };
      return [...old, made];
    });
    return made!;
  }
  async rename(id: string, name: string): Promise<Folder> {
    await this.json.change(Folders, PATH, (old = []) => {
      refuseSecond(old.filter((f) => f.id !== id), name);
      return old.map((f) => (f.id === id ? { id, name } : f));
    });
    return { id, name };
  }
  async remove(id: string): Promise<void> { await this.json.change(Folders, PATH, (old = []) => old.filter((f) => f.id !== id)); }
}

function refuseSecond(folders: readonly Folder[], name: string): void {
  if (byName(folders, name)) throw new SlateError(`You already have a folder called ${name}.`, "invalid");
}
