import type { Category } from "@slate/shared";
import { z } from "zod";
import { DATA_RULE, FORMAT_RULE, SAFE_RULE } from "./prompts.ts";
import { VariantReply, type QuestionsReply } from "./schemas.ts";

export const ReviewReply = z.object({ weak: z.array(z.object({
  number: z.number().int(), problem: z.string().describe("What is wrong with it, in a few words"),
  better: z.array(VariantReply).describe("One repaired version, or none if it can't be repaired"),
})).describe("Only the questions that shouldn't be used as they are") });

/** Has the questions read once more before a student sees them. One round only, because an AI that goes on correcting itself makes good questions worse. */
export const review = (category: Category, { ideas }: QuestionsReply, existing: readonly string[]) => {
  const numbered = ideas.flatMap(({ concept, idea, variants }) => variants.map((v) => ({ concept, idea, ...v }))).map((q, i) => ({ number: i + 1, ...q }));
  return {
    customisable: true, system: `You check exam questions that somebody else wrote for a university course, before students see them. ${DATA_RULE} ${SAFE_RULE}`,
    prompt: `Check the questions below on "${category.name}" against the material. A question is weak if:
- the material doesn't hold what is needed to answer it
- its answer is wrong, or for multiple choice another option is right too
- its mark scheme is unfair: it wants something the question doesn't ask for, or gives two marks for the same thing
- it is unclear, gives its own answer away, or doesn't make sense by itself
- it asks the same as another one below${existing.length ? " or as one the student already has" : ""}

Leave the good ones alone, and don't list them. Repair each weak one with as few changes as you can, and keep its type and difficulty. ${FORMAT_RULE}

${JSON.stringify(numbered)}${existing.length ? `\n\nThe student already has:\n${existing.map((prompt) => `- ${JSON.stringify(prompt)}`).join("\n")}` : ""}`,
  };
};

/** The questions with what the review found put right. A weak one without a repair is left out. */
export function reviewed({ ideas }: QuestionsReply, { weak }: z.infer<typeof ReviewReply>): QuestionsReply {
  const better = new Map(weak.map((w) => [w.number, w.better.slice(0, 1)]));
  let number = 0;
  return { ideas: ideas.map((idea) => ({ ...idea, variants: idea.variants.flatMap((v) => better.get(++number) ?? [v]) })).filter((idea) => idea.variants.length) };
}
