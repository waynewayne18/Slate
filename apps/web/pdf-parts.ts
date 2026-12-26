import { readdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";

const library = dirname(dirname(fileURLToPath(import.meta.resolve("pdfjs-dist"))));
/** The script that reads a PDF, then the alphabets, fonts and colours that one can use without bringing them along, and what opens two rare kinds of picture. */
const FOLDERS = ["build", "cmaps", "standard_fonts", "iccs", "wasm"];
/** The page may not run WebAssembly, so that stays behind. */
const wanted = (folder: string) => (name: string) => (folder === "build" ? name === "pdf.worker.min.mjs" : !/\.wasm$|^quickjs/.test(name));

/** Puts the files that the PDF library fetches by name under /pdf/, in the build and while developing. */
export const pdfParts: Plugin = {
  name: "pdf-parts",
  async generateBundle() {
    for (const folder of FOLDERS) for (const name of (await readdir(join(library, folder))).filter(wanted(folder))) {
      this.emitFile({ type: "asset", fileName: `pdf/${folder}/${name}`, source: await readFile(join(library, folder, name)) });
    }
  },
  configureServer({ middlewares }) {
    middlewares.use("/pdf", (request, response, next) => {
      const [, folder = "", name = ""] = /^\/(\w+)\/([\w.-]+)$/.exec(request.url ?? "") ?? [];
      if (!FOLDERS.includes(folder)) return next();
      readFile(join(library, folder, name)).then((data) => { if (/\.m?js$/.test(name)) response.setHeader("content-type", "text/javascript"); response.end(data); }, next);
    });
  },
};
