import createBidi from "bidi-js";
import type { Run } from "./letters.ts";

/** Its types are for the ES module, and Node loads the other one, which is the function itself. */
const bidi = (createBidi as unknown as typeof createBidi.default)();
const FROM_RIGHT = /[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Syriac}\p{Script=Thaana}]/u;

/** Whether a paragraph is read from the right, as Hebrew and Arabic are. */
export const readsFromRight = (text: string): boolean => FROM_RIGHT.test(text) && bidi.getEmbeddingLevels(text).paragraphs[0]!.level === 1;

/** The pieces of a line in the order they stand on paper, from left to right. The font puts the letters inside a word in order. */
export function toPaperOrder(line: Run[], fromRight: boolean): Run[] {
  const text = line.map((run) => run.text).join("");
  if (!fromRight && !FROM_RIGHT.test(text)) return line;
  // Odd levels run to the left. A higher one is a stretch that runs the other way inside a lower one, such as an English name in Hebrew.
  const { levels } = bidi.getEmbeddingLevels(text, fromRight ? "rtl" : "ltr"), pieces: (Run & { level: number })[] = [];
  let at = 0;
  for (const { text: part, font } of line) for (const letter of part) {
    const last = pieces.at(-1), level = levels[at]!;
    // Words are kept apart, because pdfkit would set them from left to right.
    if (last?.font === font && last.level === level && isSpace(last.text) === isSpace(letter)) last.text += letter;
    else pieces.push({ text: letter, font, level });
    at += letter.length;
  }
  for (let level = Math.max(...pieces.map((piece) => piece.level)); level > 0; level--) turnRound(pieces, level);
  return pieces.map(({ text: piece, font, level }) => ({ font, text: level % 2 ? mirror(piece) : piece }));
}

const isSpace = (text: string) => /^\s/.test(text);

/** Reverses the order of every stretch of pieces at this level or above. */
function turnRound(pieces: { level: number }[], level: number): void {
  for (let from = 0; from < pieces.length; from++) {
    let to = from;
    while (to < pieces.length && pieces[to]!.level >= level) to++;
    pieces.splice(from, to - from, ...pieces.slice(from, to).reverse());
    from = to;
  }
}

/** Brackets open the other way. The font knows from its letters which way a word runs, but signs by themselves have to be turned round here. */
function mirror(piece: string): string {
  const letters = [...piece].map((letter) => bidi.getMirroredCharacter(letter) ?? letter);
  return (FROM_RIGHT.test(piece) ? letters : letters.reverse()).join("");
}
