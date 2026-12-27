import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Metafile } from "esbuild";
import { repository } from "./paths.ts";

export interface Licence { name: string; version?: string; identifier?: string; text?: string }

const LICENCE_FILE = /(^|[-_.])(licen[cs]e|copying|notice|ofl|thirdpartynotices)([-_.](?!([cm]?[jt]s|json|map|html)$).*)?$/i;

/** The npm packages whose code went into a bundle. */
export async function bundledPackages({ outputs }: Metafile): Promise<Licence[]> {
  const used = Object.values(outputs).flatMap((output) => Object.entries(output.inputs)).filter(([, { bytesInOutput }]) => bytesInOutput > 0);
  const folders = new Set(used.flatMap(([path]) => /^(.*node_modules\/(?:@[^/]+\/)?[^/]+)\//.exec(path)?.[1] ?? []));
  return Promise.all([...folders].map((folder) => packageLicence(join(repository, folder))));
}

async function packageLicence(folder: string): Promise<Licence> {
  const { name, version, license } = JSON.parse(await readFile(join(folder, "package.json"), "utf8")) as { name: string; version: string; license?: string };
  return { name, version, ...(license ? { identifier: license } : {}), text: await licenceTexts(folder) };
}

/** Every licence and notice in a folder, including those a package passes on for code inside it. */
async function licenceTexts(folder: string): Promise<string> {
  const files = await readdir(folder, { recursive: true, withFileTypes: true });
  const texts = files.filter((file) => file.isFile() && LICENCE_FILE.test(file.name) && !file.parentPath.slice(folder.length).includes("node_modules"));
  return (await Promise.all(texts.map((file) => readFile(join(file.parentPath, file.name), "utf8")))).map((text) => text.trim()).join("\n\n");
}

/** One file with the licence of everything that Snow Study is made of and passes on. */
export async function writeLicences(file: string, packages: readonly Licence[]): Promise<void> {
  const from = (path: string) => licenceTexts(join(repository, path));
  const all: Licence[] = [
    { ...(await packageLicence(join(repository, "node_modules/electron"))), name: "Electron" },
    { name: "The Geist and Geist Pixel fonts", identifier: "OFL-1.1", text: await from("apps/web/src/styles/fonts") },
    { name: "The fonts in a downloaded PDF", text: await from("apps/server/src/export/fonts") },
    { name: "The GitHub Copilot runtime", text: await from("apps/server/src/connections/copilot") },
    ...new Map(packages.map((item) => [`${item.name}@${item.version}`, item])).values().toArray().sort((a, b) => a.name.localeCompare(b.name)),
  ];
  const missing = all.filter(({ text, identifier }) => !text && !identifier);
  if (missing.length) throw new Error(`No licence was found for ${missing.map(({ name }) => name).join(", ")}.`);
  const intro = `Snow Study is made with the software and fonts below, and each keeps its own licence.\nElectron contains Chromium, Node.js and others. Their licences are in LICENSES.chromium.html.\n`;
  const sections = all.map(({ name, version, identifier, text }) => {
    const title = [name, version, identifier && `(${identifier})`].filter(Boolean).join(" ");
    return `${"=".repeat(80)}\n${title}\n${"=".repeat(80)}\n\n${text || "Its package names this licence and includes no text of its own."}\n`;
  });
  await writeFile(file, [intro, ...sections].join("\n"));
}
