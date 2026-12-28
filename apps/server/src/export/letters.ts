import { join } from "node:path";
import { openSync, type Font } from "fontkit";

export type Face = "text" | "bold" | "code";
/** A stretch of text in one font. */
export interface Run { text: string; font: string }

const inFolder = (name: string) => join(import.meta.dirname, "fonts", name);
/** The first gives the page its look. The second has the signs that the first lacks. */
const fonts: Record<Face, [string, string]> = {
  text: [inFolder("Geist-Regular.ttf"), inFolder("DejaVuSans.ttf")],
  bold: [inFolder("Geist-SemiBold.ttf"), inFolder("DejaVuSans-Bold.ttf")],
  code: [inFolder("DejaVuSansMono.ttf"), inFolder("DejaVuSans.ttf")],
};
export const plainFont = fonts.text[0], boldFont = fonts.bold[0];

/** Greek, small raised and lowered signs, arrows and maths. Geist has only some of them, and λ ∈ Σ in two styles looks like a mistake. */
const SIGN = /[\p{Script=Greek}\u2070-\u209f\u2190-\u22ff]/u;
/** Nothing to see: controls, joiners, soft hyphens and the marks that turn a sign into an emoji. */
const UNSEEN = /[\p{Cc}\p{Variation_Selector}\u00ad\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/gu;
/** Stands for a character that neither font has. */
export const MISSING = "□";

const letters = new Intl.Segmenter("en", { granularity: "grapheme" });
const opened = new Map<string, Font>();
const has = (path: string, letter: string) => {
  if (!opened.has(path)) opened.set(path, openSync(path) as Font);
  return [...letter].every((c) => opened.get(path)!.hasGlyphForCodePoint(c.codePointAt(0)!));
};

/** Splits text by the font that can draw it. */
export function toRuns(text: string, face: Face): Run[] {
  const [first, second] = fonts[face], runs: Run[] = [];
  for (const { segment } of letters.segment(text.normalize("NFC").replace(UNSEEN, ""))) {
    const inFirst = (face === "code" || !SIGN.test(segment)) && has(first, segment);
    addRun(runs, inFirst ? { text: segment, font: first } : { text: has(second, segment) ? segment : MISSING, font: second });
  }
  return runs;
}

/** Text in the same font belongs in one piece, so that it can be found and copied in the finished document. */
export function addRun(runs: Run[], run: Run): void {
  const last = runs.at(-1);
  if (last?.font === run.font) last.text += run.text;
  else runs.push({ ...run });
}
