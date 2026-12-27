import { execFileSync } from "node:child_process";
import { chmod, cp, mkdir, readdir, rename, rm, stat } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { parseArgs } from "node:util";
import { flipFuses, FuseV1Options, FuseVersion } from "@electron/fuses";
import { packager, type HookFunctionArgs, type OfficialArch, type OfficialPlatform } from "@electron/packager";
import { build } from "./build.ts";
import { checkContents } from "./check-contents.ts";
import { addCopilot, COPILOT_FOLDER } from "./copilot.ts";
import { appFolder, desktop, icons, licences, packagedApp, productName, repository, systemName, work, zipFor } from "./paths.ts";

/** Makes release/Snow Study-<version>-<system>-<arch>.zip: one folder that opens without anything else being installed. */
const { values } = parseArgs({ options: {
  platform: { type: "string", default: process.platform }, arch: { type: "string", default: process.arch },
  "claude-code": { type: "boolean", default: false },
} });
const platform = values.platform as OfficialPlatform, arch = values.arch as OfficialArch, claudeCode = values["claude-code"];
const system = systemName(platform), zip = zipFor(platform, arch, claudeCode);

await build({ claudeCode });
const checkCopilot = await addCopilot(platform, arch);
const [packaged] = await packager({
  dir: appFolder, out: join(work, "packaged"), overwrite: true, quiet: true, prune: false,
  platform, arch, name: productName, icon: join(icons, "icon"),
  asar: { unpackDir: COPILOT_FOLDER },
  extraResource: licences,
  afterExtract: [keepEnglish],
  appBundleId: "io.github.waynewayne18.snow-study", appCategoryType: "public.app-category.education", appCopyright: "Copyright (c) 2026 waynewayne18",
  win32metadata: { CompanyName: productName },
});
if (!packaged) throw new Error("Nothing was packaged.");
const program = join(packaged, { darwin: `${productName}.app`, win32: `${productName}.exe` }[platform as string] ?? productName);
await setFuses(program);
if (platform === "darwin") sign(program);

const folder = packagedApp;
await rm(folder, { recursive: true, force: true });
await rename(packaged, folder);
await chmod(folder, 0o755);
await addPapers(folder);
await checkCopilot(join(folder, platform === "darwin" ? `${productName}.app/Contents/Resources` : "resources"));
await checkContents(folder, claudeCode);
await makeZip(folder, zip);
console.log(`${zip}  ${((await stat(zip)).size / 1e6).toFixed(0)} MB`);

/** Snow Study's words are English, so Chromium's other languages only add weight. */
async function keepEnglish({ buildPath }: HookFunctionArgs): Promise<void> {
  const names = await readdir(buildPath, { recursive: true });
  const languages = names.filter((name) => /\.lproj$|[\\/]?locales[\\/].*\.pak$/.test(name) && !/^en[-_.]/.test(basename(name)));
  for (const name of languages) await rm(join(buildPath, name), { recursive: true, force: true });
}

/** Turns off the ways to make Snow Study run something other than Snow Study: https://www.electronjs.org/docs/latest/tutorial/fuses */
async function setFuses(path: string): Promise<void> {
  await flipFuses(path, {
    version: FuseVersion.V1, strictlyRequireAllFuses: false,
    [FuseV1Options.RunAsNode]: false,
    [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
    [FuseV1Options.EnableNodeCliInspectArguments]: false,
    [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
    [FuseV1Options.OnlyLoadAppFromAsar]: true,
    [FuseV1Options.GrantFileProtocolExtraPrivileges]: false,
  });
}

/** Without a paid Apple certificate this is a plain "ad hoc" signature. Macs with Apple silicon call an app without one damaged. */
function sign(app: string): void {
  if (process.platform !== "darwin") { console.warn("Not signed: that needs a Mac. This copy won't open on a Mac with Apple silicon. Use the release workflow for one that will."); return; }
  execFileSync("codesign", ["--force", "--deep", "--sign", "-", app], { stdio: "inherit" });
  execFileSync("codesign", ["--verify", "--deep", "--strict", app], { stdio: "inherit" });
}

/** The page on opening Snow Study for the first time, and the licences. */
async function addPapers(to: string): Promise<void> {
  const papers = join(to, "Licences");
  await mkdir(papers);
  await rename(join(to, "LICENSES.chromium.html"), join(papers, "LICENSES.chromium.html"));
  await cp(licences, join(papers, basename(licences)));
  await cp(join(repository, "LICENSE"), join(papers, `${productName}.txt`));
  for (const name of ["LICENSE", "version"]) await rm(join(to, name));
  await cp(join(desktop, "readme", `${system}.txt`), join(to, "README.txt"));
}

/** Mac apps hold links and permissions that a plain zip loses, and then they don't open. */
async function makeZip(from: string, to: string): Promise<void> {
  await mkdir(dirname(to), { recursive: true });
  await rm(to, { force: true });
  const run = (command: string, options: string[]) => execFileSync(command, options, { cwd: dirname(from), stdio: "inherit" });
  if (process.platform === "darwin") run("ditto", ["-c", "-k", "--keepParent", "--sequesterRsrc", "--zlibCompressionLevel", "9", from, to]);
  else if (process.platform === "win32") run(join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe"), ["-a", "-c", "-f", to, "--options", "zip:compression-level=9", basename(from)]);
  else run("zip", ["-r", "-y", "-q", "-9", to, basename(from)]);
}
