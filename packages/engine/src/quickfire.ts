import type { Attempt, Question } from "@slate/shared";
import { masteryByConcept, masteryByQuestion, masteryOf } from "./mastery.ts";
import { weightedPick, type Random } from "./random.ts";

const RECENT = 5;

/** Endless mode: draws from the reviewed concepts, or from all of them, and weak ones come up more often. */
export function nextQuickfire(questions: readonly Question[], attempts: readonly Attempt[], from: ReadonlySet<string> | "all", random: Random): Question | undefined {
  const pool = questions.filter((q) => from === "all" || from.has(q.conceptId));
  const recent = new Set([...attempts].sort((a, b) => b.at.localeCompare(a.at)).slice(0, Math.min(RECENT, pool.length - 1)).map((a) => a.questionId));
  const byConcept = masteryByConcept(attempts);
  const byQuestion = masteryByQuestion(attempts);
  const struggle = (score: number) => (1 - score) ** 2;
  return weightedPick(
    pool.filter((q) => !recent.has(q.id)),
    (q) => 0.05 + struggle(masteryOf(byConcept, q.conceptId)) + struggle(masteryOf(byQuestion, q.id)),
    random,
  );
}
