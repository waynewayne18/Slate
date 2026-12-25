import type { NoteSection, Outline } from "@slate/shared";

export interface ReviseSection { id: string; number: number; title: string; concepts: string[]; /** Missing until they are written. */ notes?: NoteSection }

/** Every category in order, written or not, so a section keeps its number while the others arrive. */
export function sectionsOf(outline: Outline, notes: readonly NoteSection[]): ReviseSection[] {
  const written = new Map(notes.map((n) => [n.categoryId, n]));
  return outline.categories.map((c, i) => {
    const own = written.get(c.id);
    return { id: c.id, number: i + 1, title: own?.title ?? c.name, concepts: c.concepts.map((x) => x.name), ...(own ? { notes: own } : {}) };
  });
}

/** Which of some things in reading order is being read, given where each one starts: the last to start above `line`, or the first. */
export const lastAbove = (tops: readonly number[], line: number) => Math.max(0, tops.findLastIndex((top) => top <= line));

/** Things to ask about the section being read. What has been asked already gives way to the next concept. */
export function startersFor({ title, concepts }: Pick<ReviseSection, "title" | "concepts">, asked: ReadonlySet<string>): string[] {
  const next = (names: readonly string[], ask: (name: string) => string) => names.map(ask).filter((text) => !asked.has(text)).slice(0, 1);
  // The example starts from the second concept, so the first two aren't about the same thing.
  const shifted = [...concepts.slice(1), ...concepts.slice(0, 1)];
  return [...next(concepts, (name) => `Explain ${name} more simply`), ...next(shifted, (name) => `Give me an example of ${name}`), `Make me five harder questions on ${title}`];
}
