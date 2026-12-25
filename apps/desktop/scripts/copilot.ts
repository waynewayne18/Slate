import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import type { OfficialArch, OfficialPlatform } from "@electron/packager";
import { appFolder, repository, server, work } from "./paths.ts";

/** Where the server looks for the runtime. It must stay out of app.asar, because a program can't be started from in there. */
export const COPILOT_FOLDER = "copilot-runtime";

/**
 * Puts GitHub's Copilot runtime for one system beside the server. Its licence asks for it to be passed on unchanged,
 * so the returned check compares it again in the finished app: signing an app for a Mac can rewrite the programs inside.
 */
export async function addCopilot(platform: OfficialPlatform, arch: OfficialArch): Promise<(resources: string) => Promise<void>> {
  const system = `${platform}-${arch}`, source = join(await packageFor(system), "prebuilds", system);
  const files = [platform === "win32" ? "copilot-runtime.exe" : "copilot-runtime", "runtime.node"];
  const target = join(appFolder, COPILOT_FOLDER);
  for (const file of files) await cp(join(source, file), join(target, file));
  await cp(join(server, "src/connections/copilot/LICENSE.txt"), join(target, "LICENSE.txt"));
  return async (resources) => {
    for (const file of files) {
      const [given, packed] = await Promise.all([source, join(resources, "app.asar.unpacked", COPILOT_FOLDER)].map((folder) => readFile(join(folder, file))));
      if (!given!.equals(packed!)) throw new Error(`GitHub's ${file} was changed on its way into the app.`);
    }
  };
}

/** npm installs the package for this computer only. Another system's is fetched, and must match the fingerprint in package-lock.json. */
async function packageFor(system: string): Promise<string> {
  const name = `@microsoft/copilot-sdk-${system}`, installed = join(repository, "node_modules", name);
  if (existsSync(installed)) return installed;
  const { packages } = JSON.parse(await readFile(join(repository, "package-lock.json"), "utf8")) as { packages: Record<string, { version: string; resolved: string; integrity: string }> };
  const entry = packages[`node_modules/${name}`];
  if (!entry) throw new Error(`GitHub has no Copilot runtime for ${system}.`);
  const folder = join(work, "copilot", `${system}-${entry.version}`);
  if (existsSync(join(folder, "package"))) return join(folder, "package");
  console.log(`Fetching GitHub's Copilot runtime for ${system}`);
  const archive = Buffer.from(await (await fetch(entry.resolved)).arrayBuffer());
  if (`sha512-${createHash("sha512").update(archive).digest("base64")}` !== entry.integrity) throw new Error(`${entry.resolved} isn't the file that package-lock.json expects.`);
  await mkdir(folder, { recursive: true });
  await writeFile(join(folder, "package.tgz"), archive);
  await promisify(execFile)("tar", ["-xzf", "package.tgz"], { cwd: folder });
  return join(folder, "package");
}
