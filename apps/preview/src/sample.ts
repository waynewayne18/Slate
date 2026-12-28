import type { NoteBlock, NoteSection } from "@snow/shared";
import type { Entry } from "./diary.ts";

/** A topic written by hand. The pretend AI hands it to the real builder, which checks and files it like any other. */
export interface Sample {
  name: string;
  folder?: string;
  categories: SampleCategory[];
  /** What a student has done with it so far. Without one, everything is added at once and nothing is answered. */
  diary?: Entry[];
  /** Concepts that the student in the diary often gets wrong. */
  struggles?: string[];
}
export interface SampleCategory {
  name: string;
  /** The file it came from. Its text is made from the notes, so what the notes mark as added really isn't in it. */
  source: string;
  intro?: NoteBlock[];
  concepts: SampleConcept[];
  related: NoteSection["related"];
}
export interface SampleConcept {
  name: string;
  summary: string;
  cards: [front: string, back: string][];
  /** The tutor's replies are taken from these too. */
  notes: NoteBlock[];
  ideas: Idea[];
  /** Kept back until the student asks for more questions. */
  spare?: Idea[];
}
/** More questions than a real AI starts with, so that every screen has something to show. */
export interface Idea { idea: string; questions: SampleQuestion[] }
export type SampleQuestion = Choice | Written;
export interface Drawing { svg: string; alt: string }
/** A drawing, or a phrase to look for a photo with. */
export type Picture = Drawing | { photo: string; alt: string };
export interface Choice { ask: string; figure?: Picture; right: string; wrong: [string, string, string]; why: string }
export interface Written {
  ask: string; figure?: Picture; model: string;
  /** A `pattern` replaces the search for the point's own words where those can't tell, as with a formula or a yes or no. */
  points: [point: string, marks: number, pattern?: RegExp][];
  /** What two students might write. The diary uses them, and the tests check that they are marked fairly. */
  weak: string; good: string;
}

/** Black on white, with Snow Study's pink and blue to pick things out. It is shown as an image, so only system fonts work. */
export const drawing = (width: number, height: number, alt: string, body: string): Drawing => ({
  alt,
  svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" font-family="Arial, Helvetica, sans-serif" font-size="16" text-anchor="middle"><defs><marker id="head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0 10 5 0 10z"/></marker></defs><rect width="100%" height="100%" fill="#fff"/>${body}</svg>`,
});

/** The material as a student would have pasted it: the notes without what was added to them. */
export const sourceText = (category: SampleCategory): string =>
  [category.name, ...[...(category.intro ?? []), ...category.concepts.flatMap((c) => c.notes)].flatMap((block) => block.kind === "added" ? [] : [inWords(block)])].join("\n\n");

/** A block without its looks. A figure is what it shows. */
export function inWords(block: NoteBlock): string {
  if (block.kind === "bullets") return block.items.map((item) => `- ${item}`).join("\n");
  if (block.kind === "steps") return block.items.map((item, i) => `${i + 1}. ${item}`).join("\n");
  if (block.kind === "table") return block.rows.slice(1).map(([name, ...rest]) => `- ${name}: ${rest.join(". ")}`).join("\n");
  return block.kind === "figure" ? block.alt : block.text;
}
