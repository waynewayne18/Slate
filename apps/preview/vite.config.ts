import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { build, defineConfig, type Plugin } from "vite";

/**
 * The shared page may open inside a sandboxed frame, which has no origin of its own. There a browser refuses module scripts
 * and fonts in separate files, so the build has only ordinary scripts and one stylesheet with the fonts in it.
 */
const forSandbox: Plugin = {
  name: "for-sandbox", apply: "build",
  transformIndexHtml: { order: "post", handler: (html) => html.replace('<script type="module" crossorigin', "<script defer").replaceAll(" crossorigin ", " ") },
};

/** The sample topics are all text. In a script of their own they keep the main one small. */
const samples = fileURLToPath(new URL("src/samples/index.ts", import.meta.url));
const samplesApart: Plugin = {
  name: "samples-apart", apply: "build",
  config: () => ({ build: { rolldownOptions: { external: [samples], output: { globals: { [samples]: "slateSamples" } } } } }),
  async generateBundle() {
    const [built] = [await build({ configFile: false, logLevel: "warn", build: { write: false, lib: { entry: samples, formats: ["iife"], name: "slateSamples" } } })].flat();
    if (!built || !("output" in built)) throw new Error("The sample topics weren't built.");
    this.emitFile({ type: "asset", fileName: "assets/samples.js", source: built.output[0].code });
  },
  transformIndexHtml: () => [{ tag: "script", attrs: { defer: true, src: "./assets/samples.js" }, injectTo: "head-prepend" }],
};

/** The preview only takes text, so the library that draws PDFs would never be used. */
const withoutPdf: Plugin = { name: "without-pdf", enforce: "pre", load: (id) => (/reader[\\/]pdf\.tsx$/.test(id) ? "export const PdfPages = () => null;" : null) };

export default defineConfig({
  base: "./", plugins: [react(), samplesApart, withoutPdf, forSandbox],
  build: {
    modulePreload: false, cssCodeSplit: false, assetsInlineLimit: 100_000, chunkSizeWarningLimit: 700,
    rolldownOptions: { output: { format: "iife", entryFileNames: "assets/slate.js", assetFileNames: "assets/slate[extname]" } },
  },
  server: { host: "127.0.0.1", port: 4400, strictPort: true, fs: { allow: ["../.."] } },
});
