import type { NoteSection, Outline } from "@slate/shared";

export interface WrittenSection { id: string; number: number; title: string; concepts: string[]; /** Missing until they are written. */ notes?: NoteSection }

/** Every category in order, written or not, so a section keeps its number while the others arrive. */
export function sectionsOf(outline: Outline, notes: readonly NoteSection[]): WrittenSection[] {
  const written = new Map(notes.map((n) => [n.categoryId, n]));
  return outline.categories.map((c, i) => {
    const own = written.get(c.id);
    return { id: c.id, number: i + 1, title: own?.title ?? c.name, concepts: c.concepts.map((x) => x.name), ...(own ? { notes: own } : {}) };
  });
}
