import { defaultSettings, Settings } from "@slate/shared";
import type { Files } from "../ports.ts";
import { JsonFiles } from "./json-files.ts";

const PATH = "settings.json";

export class SettingsStore {
  private readonly json: JsonFiles;
  constructor(files: Files) { this.json = new JsonFiles(files); }

  async get(): Promise<Settings> { return { ...defaultSettings, ...(await this.json.get(Settings.partial(), PATH)) }; }
  async update(patch: Partial<Settings>): Promise<Settings> {
    const next = Settings.parse({ ...(await this.get()), ...patch });
    await this.json.put(PATH, next);
    return next;
  }
}
