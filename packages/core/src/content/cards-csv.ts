import type { Card } from "@slate/shared";

/** Two columns that Anki, Quizlet and spreadsheets import. A leading = + - @ is quoted so a spreadsheet won't run it. */
export function cardsToCsv(cards: readonly Card[]): string {
  const cell = (s: string) => `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
  return cards.map((c) => `${cell(c.front)},${cell(c.back)}`).join("\r\n") + "\r\n";
}
