import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { ProgramPackage } from "@snow/server/src/connections/copilot/program.ts";
import { repository } from "./paths.ts";

/** The systems that Snow Study is made for. */
const SYSTEMS = ["darwin-arm64", "darwin-x64", "win32-x64", "linux-x64"];

/** Where the app fetches GitHub's Copilot program for each system. The address and the fingerprint are the ones that npm wrote in package-lock.json. */
export async function copilotPrograms(): Promise<Record<string, ProgramPackage>> {
  const { packages } = JSON.parse(await readFile(join(repository, "package-lock.json"), "utf8")) as { packages: Record<string, { version: string; resolved: string; integrity: string }> };
  return Object.fromEntries(SYSTEMS.map((system) => {
    const entry = packages[`node_modules/@microsoft/copilot-sdk-${system}`];
    if (!entry?.resolved.startsWith("https://registry.npmjs.org/@microsoft/") || !entry.integrity.startsWith("sha512-")) throw new Error(`package-lock.json has no Copilot program for ${system}.`);
    return [system, { version: entry.version, url: entry.resolved, integrity: entry.integrity }];
  }));
}
