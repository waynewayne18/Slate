import type { Attempt } from "@slate/shared";

const LEARNING_RATE = 0.4;
const UNSEEN = 0.5;

/** Moving score from 0 to 1 per key. Recent answers count most, so one lucky mark does not hide a weak spot. */
function movingScore(attempts: readonly Attempt[], key: (a: Attempt) => string): Map<string, number> {
  const scores = new Map<string, number>();
  for (const a of [...attempts].sort((x, y) => x.at.localeCompare(y.at))) {
    const before = scores.get(key(a)) ?? UNSEEN;
    scores.set(key(a), before + LEARNING_RATE * (a.awarded / a.max - before));
  }
  return scores;
}

export const masteryByConcept = (attempts: readonly Attempt[]) => movingScore(attempts, (a) => a.conceptId);
export const masteryByQuestion = (attempts: readonly Attempt[]) => movingScore(attempts, (a) => a.questionId);
export const masteryOf = (scores: ReadonlyMap<string, number>, id: string) => scores.get(id) ?? UNSEEN;
