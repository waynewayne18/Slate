import { z } from "zod";

/** NUL and its neighbours are in every kind of binary file, and in no text. */
// oxlint-disable-next-line no-control-regex -- they are what it looks for
const BINARY = /[\0-\x08\x0e-\x1a]/;

/** Notes and code in whatever way they were saved. `undefined` if the file isn't text. */
export function readText(data: Uint8Array): string | undefined {
  const text = decode(data).replaceAll("\r\n", "\n");
  return BINARY.test(text) ? undefined : text;
}

function decode(data: Uint8Array): string {
  if (data[0] === 0xff && data[1] === 0xfe) return new TextDecoder("utf-16le").decode(data);
  if (data[0] === 0xfe && data[1] === 0xff) return new TextDecoder("utf-16be").decode(data);
  // Older Windows programs have their own way of saving accents and curly quotes.
  try { return new TextDecoder("utf-8", { fatal: true }).decode(data); } catch { return new TextDecoder("windows-1252").decode(data); }
}

const Lines = z.union([z.string(), z.array(z.string()).transform((lines) => lines.join(""))]);
const Notebook = z.object({
  cells: z.array(z.object({
    cell_type: z.string(), source: Lines,
    outputs: z.array(z.object({ text: Lines.optional(), data: z.object({ "text/plain": Lines.optional() }).optional() })).default([]),
  })),
});
const LONGEST_OUTPUT = 2000;

/** The writing, code and printed results of a Jupyter notebook, without the pictures and settings saved among them. */
export function readNotebook(json: string): string {
  const notebook = Notebook.safeParse(parseJson(json));
  if (!notebook.success) return json;
  return notebook.data.cells.map(({ cell_type, source, outputs }) => {
    if (cell_type !== "code") return source;
    const printed = outputs.map((o) => o.text ?? o.data?.["text/plain"] ?? "").join("").trim().slice(0, LONGEST_OUTPUT);
    return `\`\`\`\n${source}\n\`\`\`${printed && `\nOutput:\n${printed}`}`;
  }).join("\n\n");
}

function parseJson(text: string): unknown {
  try { return JSON.parse(text); } catch { return undefined; }
}
