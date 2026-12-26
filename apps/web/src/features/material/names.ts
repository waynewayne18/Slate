export const LONGEST_TOPIC = 80, LONGEST_PURPOSE = 300;
const LONGEST = 60;

/** "COMP2321_week-3 (1).pdf" becomes "COMP2321 week 3", and "02 - Paging.pdf" becomes "Paging". */
export function nameFromFile(file: string): string {
  const name = file.replace(/\.[^.\s]{1,5}$/, "").replace(/\s*\(\d+\)$/, "").replace(/[_\s]+|(?<=\S)-(?=\S)/g, " ").replace(/^\s*\d{1,2}[\s.-]+(?=\p{L})/u, "").trim();
  return cut(name.charAt(0).toUpperCase() + name.slice(1));
}

const plainLines = (text: string) => text.split("\n").map((line) => line.replace(/^[\s#>*•-]+/, "").trim()).filter(Boolean);

/** Something to call a set of notes in a list: how they begin. */
export const nameFromText = (text: string) => cut(plainLines(text)[0] ?? "Notes");

/** The first line, if it is short and has something below it. */
export function headingOf(text: string): string | undefined {
  const [first, second] = plainLines(text);
  return first && second && cut(first) === first ? first : undefined;
}

/** Cuts a long name between words where it can. */
function cut(name: string): string {
  const letters = [...name];
  return letters.length <= LONGEST ? name : `${letters.slice(0, LONGEST).join("").replace(/\s+\S*$/, "")}…`;
}
