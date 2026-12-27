import type { Card } from "@slate/shared";

/** Without it at the start of a file, Excel takes "≤" for three other characters. Anki leaves it out. */
const UTF8_MARK = "\uFEFF";

/** Two columns that Anki, Quizlet and spreadsheets import. A leading = + - @ is quoted so a spreadsheet won't run it. */
export function cardsToCsv(cards: readonly Card[]): string {
  const cell = (s: string) => `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
  return UTF8_MARK + cards.map((c) => `${cell(c.front)},${cell(c.back)}`).join("\r\n") + "\r\n";
}
