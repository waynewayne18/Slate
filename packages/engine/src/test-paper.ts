import type { Outline, Question, Step } from "@slate/shared";
import { shuffle, type Random } from "./random.ts";

/** What a paper aims for. It has fewer when the topic has too few ideas, and more when it has many concepts. */
export const TEST_MARKS = 60;

/** A paper covers every concept once before any gets a second question, and never repeats an idea. */
export function planTest(outline: Outline, questions: readonly Question[], targetMarks: number, random: Random): Step[] {
  const concepts = outline.categories.flatMap((c) => c.concepts.map((x) => x.id));
  const pools = new Map(concepts.map((id) => [id, shuffle(questions.filter((q) => q.conceptId === id), random)
    .sort((a, b) => Number(a.type === "mcq") - Number(b.type === "mcq"))]));
  const ideas = new Set<string>();
  const picked: Question[] = [];
  let marks = 0;
  for (let round = 0; ; round++) {
    let added = false;
    for (const id of concepts) {
      if (round > 0 && marks >= targetMarks) break;
      const q = pools.get(id)!.find((x) => !ideas.has(x.ideaId));
      if (!q) continue;
      ideas.add(q.ideaId);
      picked.push(q);
      marks += q.marks;
      added = true;
    }
    if (!added || marks >= targetMarks) break;
  }
  return picked.sort((a, b) => a.marks - b.marks).map((q) => ({ kind: "question", cycle: 1, questionId: q.id, purpose: "new" }));
}
