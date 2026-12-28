import type { Card, Category, Concept, Figure, NoteBlock, NoteSection, Outline, Question } from "@snow/shared";
import { shuffle, type Random } from "@snow/engine";
import type { z } from "zod";
import { nameKey, uniqueId } from "../names.ts";
import type { FindImage } from "../ports.ts";
import { byName } from "../storage/topic-store.ts";
import type { CardsReply, NotesReply, OutlineReply, QuestionsReply, VariantReply } from "./schemas.ts";

type Variant = z.infer<typeof VariantReply>;

/** Adds newly found concepts to the map. What is already there keeps its ids, because questions and attempts point at them. */
export function mergeOutline(existing: Outline, reply: z.infer<typeof OutlineReply>, sourceIds: string[]): Outline {
  const categories = existing.categories.map((c) => ({ ...c, concepts: [...c.concepts] }));
  const known = categories.flatMap((c) => c.concepts);
  const add = (into: Concept[], found: Omit<Concept, "id">) => {
    if (byName(known, found.name)) return;
    const concept = { ...found, id: uniqueId(found.name, new Set(known.map((c) => c.id))) };
    known.push(concept);
    into.push(concept);
  };
  for (const found of reply.categories) {
    const category = byName(categories, found.name) ?? { id: uniqueId(found.name, new Set(categories.map((c) => c.id))), name: found.name, concepts: [] };
    found.concepts.forEach((concept) => add(category.concepts, concept));
    if (category.concepts.length && !categories.includes(category)) categories.push(category);
  }
  return { categories, sourceIds };
}

/** Drops questions that couldn't be marked fairly, and reports the concepts that are left without any. */
export async function toQuestions(category: Category, reply: QuestionsReply, existing: readonly Question[], findImage: FindImage, random: Random): Promise<{ questions: Question[]; gaps: Concept[] }> {
  const questions: Question[] = [];
  const all = () => [...existing, ...questions];
  for (const { concept: name, idea, variants } of reply.ideas) {
    const concept = byName(category.concepts, name);
    if (!concept) continue;
    const ideaId = all().find((q) => q.conceptId === concept.id && nameKey(q.idea) === nameKey(idea))?.ideaId ?? crypto.randomUUID();
    for (const v of variants) {
      const body = toBody(v, random);
      if (!body || all().some((q) => q.prompt === v.prompt)) continue;
      const figure = await toFigure(v, findImage);
      // A question written around a figure is unanswerable without it.
      if (figure === "missing") continue;
      questions.push({ id: crypto.randomUUID(), categoryId: category.id, conceptId: concept.id, ideaId, idea, difficulty: v.difficulty, prompt: v.prompt, modelAnswer: v.modelAnswer, ...(figure ? { figure } : {}), ...body });
    }
  }
  return { questions, gaps: untested(category, all()) };
}

/** The concepts that no question tests. */
export function untested(category: Category, questions: readonly Question[]): Concept[] {
  const tested = new Set(questions.map((q) => q.conceptId));
  return category.concepts.filter((c) => !tested.has(c.id));
}

type Body = { type: "mcq"; marks: number; options: string[]; answerIndex: number } | { type: "written"; marks: number; markScheme: { point: string; marks: number }[] };
function toBody(v: Variant, random: Random): Body | undefined {
  if (v.type === "mcq") {
    const right = v.options[v.answerIndex];
    if (right === undefined || v.options.length < 3 || new Set(v.options).size !== v.options.length) return undefined;
    const options = shuffle(v.options, random);
    return { type: "mcq", marks: 1, options, answerIndex: options.indexOf(right) };
  }
  const markScheme = v.markScheme.filter((p) => p.marks > 0 && p.point.trim());
  return markScheme.length ? { type: "written", marks: markScheme.reduce((n, p) => n + p.marks, 0), markScheme } : undefined;
}

async function toFigure(v: Variant, findImage: FindImage): Promise<Figure | undefined | "missing"> {
  const { kind, value, alt } = v.figure;
  if (kind === "none") return undefined;
  if (kind === "svg") {
    const svg = drawingIn(value);
    return svg ? { kind: "svg", svg, alt } : "missing";
  }
  const found = await findImage(value).catch(() => undefined);
  return found ? { kind: "image", alt, ...found } : "missing";
}

function drawingIn(text: string): string | undefined {
  const svg = /<svg[\s\S]*<\/svg>/i.exec(text)?.[0];
  return svg?.includes("xmlns=") ? svg : svg?.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
}

/** Leaves out a card that asks the same as one before it. */
export function toCards(category: Category, reply: z.infer<typeof CardsReply>, existing: readonly Card[]): Card[] {
  const asked = new Set(existing.map((c) => nameKey(c.front)));
  return reply.cards.flatMap((c) => {
    const concept = byName(category.concepts, c.concept), key = nameKey(c.front);
    if (asked.has(key) || !c.front.trim() || !c.back.trim()) return [];
    asked.add(key);
    return concept ? [{ id: crypto.randomUUID(), conceptId: concept.id, front: c.front, back: c.back }] : [];
  });
}

/** Keeps a link only if it came from the research step, so an invented URL never reaches the notes. */
export function toNotes(category: Category, reply: z.infer<typeof NotesReply>, findings: string): NoteSection {
  const known = linksIn(findings);
  const reference = (r: { sourceTitle: string; sourceUrl: string }) => (known.has(r.sourceUrl) ? { sourceTitle: r.sourceTitle || r.sourceUrl, sourceUrl: r.sourceUrl } : {});
  return {
    categoryId: category.id, title: category.name, conceptIds: category.concepts.map((c) => c.id),
    blocks: reply.blocks.flatMap((b): NoteBlock[] => {
      if (b.kind === "bullets" || b.kind === "steps") return some(b.items).length ? [{ kind: b.kind, items: some(b.items) }] : [];
      if (b.kind === "table") return toTable(b.rows);
      if (b.kind === "figure") { const svg = drawingIn(b.text); return svg ? [{ kind: "figure", svg, alt: b.alt }] : []; }
      if (!b.text.trim()) return [];
      if (b.kind === "added") return [{ kind: "added", text: b.text, ...reference(b) }];
      if (b.kind !== "heading") return [{ kind: b.kind, text: b.text }];
      const concept = byName(category.concepts, b.text);
      return [{ kind: "heading", text: b.text, ...(concept ? { conceptId: concept.id } : {}) }];
    }),
    related: reply.related.map((r) => ({ text: r.text, ...reference(r) })),
  };
}

const some = (items: readonly string[]) => items.filter((item) => item.trim());

/** Fills up rows that came out too short. What would have only one row or column is said without a table. */
function toTable(rows: readonly (readonly string[])[]): NoteBlock[] {
  const full = rows.filter((row) => some(row).length), columns = Math.max(0, ...full.map((row) => row.length));
  if (full.length < 2 || columns < 2) return full.length ? [{ kind: "bullets", items: some(full.flat()) }] : [];
  return [{ kind: "table", rows: full.map((row) => Array.from({ length: columns }, (_, i) => row[i] ?? "")) }];
}

/** Brackets belong to a link when they come in pairs, as in ".../wiki/Set_(mathematics)". The marks after a link don't. */
const linksIn = (text: string) => new Set([...text.matchAll(/https?:\/\/(?:[^\s<>"`()[\]]|\([^\s<>"`()]*\)|\[[^\s<>"`[\]]*\])+/g)].map(([link]) => link.replace(/[.,;:!?'*]+$/, "")));
