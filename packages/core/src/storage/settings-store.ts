import { defaultSettings, Settings } from "@slate/shared";
import type { Files } from "../ports.ts";
import { JsonFiles } from "./json-files.ts";

const PATH = "settings.json";

export class SettingsStore {
  private readonly json: JsonFiles;
  constructor(files: Files) { this.json = new JsonFiles(files); }

  async get(): Promise<Settings> { return { ...defaultSettings, ...(await this.json.get(Settings.partial(), PATH)) }; }
  update(patch: Partial<Settings>): Promise<Settings> {
    return this.json.change(Settings.partial(), PATH, (old) => Settings.parse({ ...defaultSettings, ...old, ...patch }));
  }
}
