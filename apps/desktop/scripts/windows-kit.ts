import { execFileSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

/** Runs one of the programs of Microsoft's Windows SDK, the newest one there is. */
export function windowsKit(program: string, ...options: string[]): void {
  const kits = join(process.env["ProgramFiles(x86)"] ?? "C:\\Program Files (x86)", "Windows Kits", "10", "bin");
  const versions = existsSync(kits) ? readdirSync(kits).filter((name) => existsSync(join(kits, name, "x64", program))) : [];
  const newest = versions.sort((a, b) => a.localeCompare(b, "en", { numeric: true })).at(-1);
  if (!newest) throw new Error(`This needs ${program}, from the Windows SDK: https://developer.microsoft.com/windows/downloads/windows-sdk/`);
  execFileSync(join(kits, newest, "x64", program), options, { stdio: ["ignore", "ignore", "inherit"] });
}
