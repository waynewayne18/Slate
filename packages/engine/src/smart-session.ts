import type { Attempt, Card, Outline, Question, Step } from "@slate/shared";
import { masteryByConcept, masteryOf } from "./mastery.ts";
import { shuffle, type Random } from "./random.ts";

/** Marks of new material one cycle should hold before the next one starts. */
const MARKS_PER_CYCLE = 14;
export const MAX_CONCEPTS_PER_CYCLE = 4;
/** With more, the questions are too long in coming. Another session picks again, so the rest get their turn. */
export const MAX_CARDS_PER_CYCLE = 4;
/** How many questions a session has if nobody says. It takes about half an hour. */
export const SMART_QUESTIONS = 20;
/** Enough to learn a concept, to be asked about it again, and to meet it once more at the end. */
export const QUESTIONS_PER_CONCEPT = 3;
/** One question in so many is kept for the final round. */
export const FINAL_ONE_IN = 4;
const RECALL_PER_CYCLE = 2;

export interface SmartPlanInput {
  outline: Outline; cards: readonly Card[]; questions: readonly Question[]; attempts: readonly Attempt[]; random: Random;
  /** How many questions to ask. There are fewer when the topic hasn't got that many. */
  count?: number;
  /** Takes the topic in another order than the one it is learned in. */
  mixed?: boolean;
}

/**
 * Cycle = a few cards, then questions on them, then recall questions from earlier cycles.
 * A final round goes back over concepts from the whole session. The number of cycles follows from how much is asked.
 */
export function planSmartSession({ outline, cards, questions, attempts, random, count = SMART_QUESTIONS, mixed = false }: SmartPlanInput): { cycles: number; steps: Step[] } {
  const mastery = masteryByConcept(attempts), weakestFirst = (a: string, b: string) => masteryOf(mastery, a) - masteryOf(mastery, b);
  const pools = rankedPools(questions, attempts, random);
  const picks = pickQuestions(pools, count, weakestFirst);

  const last = shuffle([...picks.keys()].filter((id) => picks.get(id)!.length > 1), random).slice(0, Math.floor([...picks.values()].flat().length / FINAL_ONE_IN)).map((id) => picks.get(id)!.pop()!);
  const mix = <T>(list: readonly T[]) => (mixed ? shuffle(list, random) : list);
  const groups = groupConcepts(mix(outline.categories).flatMap((c) => mix(c.concepts)).map((c) => c.id).filter((id) => picks.has(id)), (id) => sumOfMarks(picks.get(id)!));
  // Taken out of the cycle where the concept is new before any step is written, so nothing is asked twice.
  const recalls = groups.map((_, i) => shuffle(groups.slice(0, i).flat(), random).sort(weakestFirst).filter((id) => picks.get(id)!.length > 1).slice(0, RECALL_PER_CYCLE).map((id) => picks.get(id)!.pop()!));

  const question = (cycle: number, purpose: "new" | "recall" | "final") => (q: Question): Step => ({ kind: "question", cycle, questionId: q.id, purpose });
  const steps = groups.flatMap((group, i): Step[] => [
    ...pickCards(cards, group, random).map((card): Step => ({ kind: "card", cycle: i + 1, cardId: card.id })),
    ...group.flatMap((id) => picks.get(id)!).sort((a, b) => a.marks - b.marks).map(question(i + 1, "new")),
    ...recalls[i]!.map(question(i + 1, "recall")),
  ]);
  return { cycles: groups.length, steps: [...steps, ...last.map(question(groups.length + 1, "final"))] };
}

/** Each concept's questions, best first: those that haven't been answered, and different ideas before variations of the same one. */
function rankedPools(questions: readonly Question[], attempts: readonly Attempt[], random: Random): Map<string, { ranked: Question[]; answered: number }> {
  const done = new Set(attempts.map((a) => a.questionId));
  return new Map([...Map.groupBy(questions, (q) => q.conceptId)].map(([id, pool]) => {
    const fresh = (q: Question) => Number(done.has(q.id)), ideas = new Map<string, number>();
    const turns = shuffle(pool, random).sort((a, b) => fresh(a) - fresh(b)).map((q) => {
      const turn = ideas.get(q.ideaId) ?? 0;
      ideas.set(q.ideaId, turn + 1);
      return { q, turn };
    });
    return [id, { ranked: turns.sort((a, b) => fresh(a.q) - fresh(b.q) || a.turn - b.turn).map(({ q }) => q), answered: pool.filter((q) => done.has(q.id)).length / pool.length }];
  }));
}

/** Takes few enough concepts that each gets several questions. Those with the most left to answer go first, and then the weakest, so that sessions work their way through the topic. */
function pickQuestions(pools: ReturnType<typeof rankedPools>, count: number, weakestFirst: (a: string, b: string) => number): Map<string, Question[]> {
  const picks = new Map<string, Question[]>();
  let room = count;
  for (const id of [...pools.keys()].sort((a, b) => pools.get(a)!.answered - pools.get(b)!.answered || weakestFirst(a, b))) {
    if (room <= 0) break;
    picks.set(id, []);
    room -= Math.min(QUESTIONS_PER_CONCEPT, pools.get(id)!.ranked.length);
  }
  for (let turn = 0, left = count, before = Infinity; left > 0 && left < before; turn++) {
    before = left;
    for (const [id, picked] of picks) { const q = pools.get(id)!.ranked[turn]; if (q && left > 0) { picked.push(q); left--; } }
  }
  return picks;
}

/** Cards on these concepts, shared out between them and kept in the order they were written. */
function pickCards(cards: readonly Card[], group: readonly string[], random: Random): Card[] {
  const turns = group.flatMap((id) => shuffle(cards.filter((c) => c.conceptId === id), random).map((card, turn) => ({ card, turn })));
  const picked = new Set(turns.sort((a, b) => a.turn - b.turn).slice(0, MAX_CARDS_PER_CYCLE).map(({ card }) => card));
  return cards.filter((c) => picked.has(c));
}

const sumOfMarks = (questions: readonly Question[]) => questions.reduce((sum, q) => sum + q.marks, 0);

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
