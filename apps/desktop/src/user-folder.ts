import { existsSync } from "node:fs";
import { join } from "node:path";

/** What Snow Study was called up to version 1.7.1. */
export const EARLIER_NAME = "Slate";

/**
 * The folder for the student's work and settings. Whoever used it under its earlier name keeps the folder of that time,
 * so nothing has to be moved, and an old copy still finds everything. `usual` is the one that Electron gives.
 */
export function userFolder(usual: string, appData: string): string {
  const earlier = join(appData, EARLIER_NAME), used = (folder: string) => existsSync(join(folder, "data"));
  return !used(usual) && used(earlier) ? earlier : usual;
}
