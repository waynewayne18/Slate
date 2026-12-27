import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";

export const repository = resolve(import.meta.dirname, "../../..");
export const desktop = join(repository, "apps/desktop");
export const server = join(repository, "apps/server");
export const web = join(repository, "apps/web");

/** Everything made on the way to a zip. */
export const work = join(desktop, "dist");
/** What becomes app.asar: a few bundled files, with nothing left to install. */
export const appFolder = join(work, "app");
export const icons = join(work, "icon");
export const licences = join(work, "THIRD-PARTY-LICENCES.txt");

export const { productName, version } = JSON.parse(readFileSync(join(desktop, "package.json"), "utf8")) as { productName: string; version: string };

const SYSTEMS: Record<string, string> = { darwin: "mac", win32: "windows", linux: "linux" };
/** What people call `platform`. */
export function systemName(platform: string): string {
  const name = SYSTEMS[platform];
  if (!name) throw new Error("Snow Study is packaged for darwin, win32 and linux.");
  return name;
}

/** How the files that people download begin. Without spaces, which GitHub would turn into dots. */
const fileName = `${productName.replaceAll(" ", "-")}-${version}`;

/** The app as `npm run package` leaves it, before it is zipped. */
export const packagedApp = join(work, "packaged", productName);
/** What goes to the Microsoft Store. It only opens on a computer once the Store has signed it. */
export const storePackage = join(repository, "release", `${fileName}-microsoft-store.msix`);

/** Where the finished zip goes. A copy with the owner's own Claude Code says so in its name, so that it isn't passed on by mistake. */
export const zipFor = (platform: string, arch: string, claudeCode = false) =>
  join(repository, "release", `${fileName}-${systemName(platform)}-${arch}${claudeCode ? "-personal" : ""}.zip`);
