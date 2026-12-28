import type { Attempt, Question, Recall, RecallState } from "@snow/shared";

/** So many answers on a concept say more than what was written about it before them. */
const ANSWERS_SAY_MORE = 3;
/** Concepts by id, for as long as what the student wrote about them is the best that is known. */
export type Known = ReadonlyMap<string, { state: RecallState; missed: ReadonlySet<string> }>;

/** The newest thing written about each concept counts, until enough questions on it have been answered. */
export function knownFrom(recalls: readonly Recall[], attempts: readonly Pick<Attempt, "conceptId" | "at">[]): Known {
  const answered = Map.groupBy(attempts, (a) => a.conceptId);
  return new Map([...recalls].sort((a, b) => a.at.localeCompare(b.at)).flatMap(({ at, concepts }) => concepts
    .map(({ conceptId, state, missed }) => [conceptId, { state, missed: new Set(missed), at }] as const))
    .filter(([id, { at }]) => (answered.get(id) ?? []).filter((a) => a.at > at).length < ANSWERS_SAY_MORE));
}

const URGENCY: Record<RecallState, number> = { wrong: 0, missing: 1, partly: 2, solid: 4 };
/** Lower comes sooner. A concept that nothing was written about stands between those with gaps and the solid ones. */
export const urgencyOf = (known: Known, concept: string): number => { const state = known.get(concept)?.state; return state ? URGENCY[state] : 3; };

/** The gaps come in this order, and everything else stays in the order the topic is learned. */
export const soonest = (known: Known, concept: string): number => Math.min(3, urgencyOf(known, concept));

/** Whether the student left out or mixed up something about it. */
export const isGap = (known: Known, concept: string): boolean => { const state = known.get(concept)?.state; return state !== undefined && state !== "solid"; };

/** Somebody who doesn't know it yet begins with the easy ones, and somebody who does gets the hard ones. */
const BEST: Record<RecallState, Question["difficulty"][]> = { wrong: ["easy", "medium", "hard"], missing: ["easy", "medium", "hard"], partly: ["medium", "easy", "hard"], solid: ["hard", "medium", "easy"] };
/** Lower fits better: first the ideas that were left out, and then the difficulty. */
export function fitOf(known: Known, { conceptId, ideaId, difficulty }: Question): number {
  const own = known.get(conceptId);
  return own ? (own.missed.has(ideaId) ? 0 : 3) + BEST[own.state].indexOf(difficulty) : 0;
}
