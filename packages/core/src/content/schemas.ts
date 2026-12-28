import { z } from "zod";

/** The shapes an AI replies in. They hold no ids of ours: `normalise.ts` gives those out and checks every value. */
export const DoubtReply = z.object({
  unsure: z.boolean(),
  question: z.string().describe("Empty if you aren't unsure"),
  guesses: z.array(z.string()).describe("Up to three likely answers of a few words each, empty if you aren't unsure"),
});

export const OutlineReply = z.object({
  categories: z.array(z.object({ name: z.string(), concepts: z.array(z.object({ name: z.string(), summary: z.string() })) })),
});

export const VariantReply = z.object({
  type: z.enum(["mcq", "written"]),
  difficulty: z.enum(["easy", "medium", "hard"]),
  prompt: z.string(),
  options: z.array(z.string()).describe("Four options for mcq, empty for written"),
  answerIndex: z.number().int().describe("Index of the right option for mcq, -1 for written"),
  markScheme: z.array(z.object({ point: z.string(), marks: z.number().int() })).describe("Written only: one entry per creditable point"),
  modelAnswer: z.string(),
  figure: z.object({
    kind: z.enum(["none", "svg", "photo"]),
    value: z.string().describe("svg: full <svg> markup with a viewBox. photo: a short search phrase. none: empty"),
    alt: z.string(),
  }),
});
export const QuestionsReply = z.object({
  ideas: z.array(z.object({ concept: z.string().describe("The concept's exact name"), idea: z.string().describe("One examinable thing, in a short phrase"), variants: z.array(VariantReply) })),
});
export type QuestionsReply = z.infer<typeof QuestionsReply>;

export const LessonsReply = z.object({ lessons: z.array(z.object({ idea: z.number().int().describe("The number of the idea"), front: z.string(), back: z.string() })) });

export const CardsReply = z.object({ cards: z.array(z.object({ concept: z.string(), front: z.string(), back: z.string() })) });

const Reference = { sourceTitle: z.string().describe("Empty if there is no source"), sourceUrl: z.string().describe("Only a URL from the research list, else empty") };
export const NotesReply = z.object({
  blocks: z.array(z.object({
    kind: z.enum(["heading", "key", "paragraph", "bullets", "steps", "table", "figure", "example", "mistake", "code", "added"]),
    text: z.string().describe("The svg for a figure. Empty for bullets, steps and tables"), items: z.array(z.string()).describe("Bullets and steps only"),
    rows: z.array(z.array(z.string())).describe("Tables only. The first row names the columns"), alt: z.string().describe("Figures only: what it shows, for someone who can't see it"), ...Reference,
  })),
  related: z.array(z.object({ text: z.string(), ...Reference })),
});
