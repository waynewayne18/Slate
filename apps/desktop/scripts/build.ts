import { cp, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { build as bundle, type Plugin } from "esbuild";
import { build as buildScreens } from "vite";
import { copilotPrograms } from "./copilot.ts";
import { drawIcons } from "./icon.ts";
import { bundledPackages, writeLicences, type Licence } from "./licences.ts";
import { appFolder, desktop, icons, licences, productName, repository, server, version, web } from "./paths.ts";

export interface BuildOptions {
  /** Puts in the connection to the Claude Code signed in on this computer. That is for the owner's own copy, never for one that is shared. */
  claudeCode: boolean;
  /** The address of the server for Snow Study's own credits. Without one the app doesn't offer any. */
  creditsServer?: string | undefined;
}

/** Fills `appFolder`, `icons` and `licences`. */
export async function build({ claudeCode, creditsServer = "" }: BuildOptions): Promise<void> {
  await rm(appFolder, { recursive: true, force: true });
  const packages = [...(await bundlePrograms(claudeCode, creditsServer)), ...(await bundleScreens())];
  await cp(join(server, "src/export/fonts"), join(appFolder, "fonts"), { recursive: true });
  // A table of letters that a package used for the PDF reads from beside its own code.
  await cp(join(repository, "node_modules/unicode-properties/data.trie"), join(appFolder, "data.trie"));
  await drawIcons(icons);
  await cp(join(icons, "icon.png"), join(appFolder, "icon.png"));
  await writeLicences(licences, packages);
  await writeFile(join(appFolder, "package.json"), JSON.stringify({ name: "snow-study", productName, version, type: "module", main: "main.js" }));
}

/** The window's program, the server, and the server's reader of PDF and Office files. */
async function bundlePrograms(claudeCode: boolean, creditsServer: string): Promise<Licence[]> {
  const { metafile } = await bundle({
    entryPoints: { main: join(desktop, "src/main.ts"), "server-process": join(desktop, "src/server-process.ts"), "document-worker": join(server, "src/uploads/document-worker.ts") },
    outdir: appFolder, absWorkingDir: repository,
    bundle: true, platform: "node", format: "esm", target: "node24", external: ["electron"],
    minifyWhitespace: true, minifySyntax: true, legalComments: "none", metafile: true, logLevel: "warning",
    define: { CLAUDE_CODE: String(claudeCode), CREDITS_SERVER: JSON.stringify(creditsServer), COPILOT_PROGRAMS: JSON.stringify(await copilotPrograms()), VERSION: JSON.stringify(version), "process.env.NODE_ENV": '"production"' },
    // Older packages still call require, which a module doesn't have.
    banner: { js: 'import { createRequire as requireFrom } from "node:module"; const require = requireFrom(import.meta.url);' },
    plugins: [
      // The Copilot SDK can load its runtime into this process with koffi. Snow Study runs it as a separate program instead.
      swap(/node_modules[\\/]koffi[\\/]/, "export default undefined;"),
      ...(claudeCode ? [] : [swap(/connections[\\/]claude-code[\\/]index\.ts$/, "export const claudeCodeConnection = undefined;")]),
    ],
  });
  return bundledPackages(metafile);
}

/** Uses `contents` in place of a file that shouldn't be in the app. */
const swap = (filter: RegExp, contents: string): Plugin => ({ name: `without ${filter}`, setup: (build) => { build.onLoad({ filter }, () => ({ contents })); } });

async function bundleScreens(): Promise<Licence[]> {
  const list = "licences.json", outDir = join(appFolder, "web");
  await buildScreens({ root: web, logLevel: "warn", build: { outDir, emptyOutDir: true, chunkSizeWarningLimit: 2000, license: { fileName: list } } });
  const packages = JSON.parse(await readFile(join(outDir, list), "utf8")) as Licence[];
  await rm(join(outDir, list));
  return packages;
}
