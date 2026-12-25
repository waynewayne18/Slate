import type { Attempt, Card, Outline, Question, Step } from "@slate/shared";
import { masteryByConcept, masteryOf } from "./mastery.ts";
import { shuffle, type Random } from "./random.ts";

/** Marks of new material one cycle should hold before the next one starts. */
const MARKS_PER_CYCLE = 14;
export const MAX_CONCEPTS_PER_CYCLE = 4;
/** With more, the questions are too long in coming. Another session picks again, so the rest get their turn. */
export const MAX_CARDS_PER_CYCLE = 4;
const NEW_PER_CONCEPT = 3;
const RECALL_PER_CYCLE = 2;

export interface SmartPlanInput {
  outline: Outline; cards: readonly Card[]; questions: readonly Question[]; attempts: readonly Attempt[]; random: Random;
}

/**
 * Cycle = a few cards, then questions on them, then recall questions from earlier cycles.
 * The number of cycles follows from how much the material can be examined on.
 * A final round covers every concept seen in the session.
 */
export function planSmartSession(input: SmartPlanInput): { cycles: number; steps: Step[] } {
  const { outline, cards, questions, attempts, random } = input;
  const answered = new Set(attempts.map((a) => a.questionId));
  const used = new Set<string>();
  const mastery = masteryByConcept(attempts);

  const pools = new Map<string, Question[]>();
  for (const q of questions) pools.set(q.conceptId, [...(pools.get(q.conceptId) ?? []), q]);
  // Unanswered questions first, so repeat sessions show the other variations.
  for (const [id, pool] of pools) pools.set(id, shuffle(pool, random).sort((a, b) => Number(answered.has(a.id)) - Number(answered.has(b.id))));

  const take = (conceptId: string, count: number, spreadIdeas = false): Question[] => {
    const free = (pools.get(conceptId) ?? []).filter((q) => !used.has(q.id));
    const picked: Question[] = [];
    const ideas = new Set<string>();
    for (const q of free) {
      if (picked.length === count) break;
      if (spreadIdeas && ideas.has(q.ideaId)) continue;
      ideas.add(q.ideaId);
      picked.push(q);
    }
    picked.forEach((q) => used.add(q.id));
    return picked;
  };

  const concepts = outline.categories.flatMap((c) => c.concepts).filter((c) => pools.has(c.id));
  // The final round is reserved up front, so it is never starved by the cycles.
  const reserved = concepts.flatMap((c) => ((pools.get(c.id)?.length ?? 0) > 1 ? take(c.id, 1) : []));
  const groups = groupConcepts(concepts.map((c) => c.id), (id) => Math.min(NEW_PER_CONCEPT, pools.get(id)!.length) * averageMarks(pools.get(id)!));

  const steps: Step[] = [];
  const question = (cycle: number, purpose: "new" | "recall" | "final") => (q: Question): Step => ({ kind: "question", cycle, questionId: q.id, purpose });
  const seen: string[] = [];
  groups.forEach((group, i) => {
    const cycle = i + 1;
    for (const card of pickCards(cards, group, random)) steps.push({ kind: "card", cycle, cardId: card.id });
    const fresh = group.flatMap((id) => take(id, NEW_PER_CONCEPT, true));
    steps.push(...fresh.sort((a, b) => a.marks - b.marks).map(question(cycle, "new")));
    const weakestFirst = shuffle(seen, random).sort((a, b) => masteryOf(mastery, a) - masteryOf(mastery, b));
    const recall: Question[] = [];
    for (const id of weakestFirst) if (recall.length < RECALL_PER_CYCLE) recall.push(...take(id, 1));
    steps.push(...recall.map(question(cycle, "recall")));
    seen.push(...group);
  });
  steps.push(...shuffle(reserved, random).map(question(groups.length + 1, "final")));
  return { cycles: groups.length, steps };
}

/** Cards on these concepts, shared out between them and kept in the order they were written. */
function pickCards(cards: readonly Card[], group: readonly string[], random: Random): Card[] {
  const turns = group.flatMap((id) => shuffle(cards.filter((c) => c.conceptId === id), random).map((card, turn) => ({ card, turn })));
  const picked = new Set(turns.sort((a, b) => a.turn - b.turn).slice(0, MAX_CARDS_PER_CYCLE).map(({ card }) => card));
  return cards.filter((c) => picked.has(c));
}

function averageMarks(pool: readonly Question[]): number {
  return pool.reduce((sum, q) => sum + q.marks, 0) / pool.length;
}

function groupConcepts(ids: readonly string[], weight: (id: string) => number): string[][] {
  const groups: string[][] = [];
  let load = Infinity;
  for (const id of ids) {
    const w = weight(id);
    const current = groups.at(-1);
    if (!current || current.length === MAX_CONCEPTS_PER_CYCLE || load + w > MARKS_PER_CYCLE) {
      groups.push([id]);
      load = w;
    } else {
      current.push(id);
      load += w;
    }
  }
  return groups;
}
