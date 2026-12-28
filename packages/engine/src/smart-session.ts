import type { Attempt, Card, Outline, Question, Recall, Step } from "@snow/shared";
import { masteryByConcept, masteryOf } from "./mastery.ts";
import { shuffle, type Random } from "./random.ts";
import { fitOf, knownFrom, soonest, urgencyOf, type Known } from "./recall.ts";

/** Marks of new material one cycle should hold before the next one starts. */
const MARKS_PER_CYCLE = 14;
export const MAX_CONCEPTS_PER_CYCLE = 4;
/** How many questions a session has if nobody says. It takes about half an hour. */
export const SMART_QUESTIONS = 20;
/** Enough to learn a concept, to be asked about it again, and to meet it once more at the end. */
export const QUESTIONS_PER_CONCEPT = 3;
/** One question in so many is kept for the final round. */
export const FINAL_ONE_IN = 4;
const RECALL_PER_CYCLE = 2;

export interface SmartPlanInput {
  outline: Outline; questions: readonly Question[]; attempts: readonly Attempt[]; random: Random;
  /** How many questions to ask. There are fewer when the topic hasn't got that many. */
  count?: number;
  /** What the student wrote from memory. What was wrong or missing there comes first, with questions that fit how much they know. */
  recalls?: readonly Recall[];
  /** Takes the topic in another order than the one it is learned in. */
  mixed?: boolean;
}

/**
 * Cycle = new questions, then recall questions from earlier cycles. `dealCards` puts the cards before them.
 * A final round goes back over concepts from the whole session. The number of cycles follows from how much is asked.
 */
export function planSmartSession({ outline, questions, attempts, random, recalls = [], count = SMART_QUESTIONS, mixed = false }: SmartPlanInput): { cycles: number; steps: Step[] } {
  const mastery = masteryByConcept(attempts), weakestFirst = (a: string, b: string) => masteryOf(mastery, a) - masteryOf(mastery, b);
  const known = knownFrom(recalls, attempts), pools = rankedPools(questions, attempts, known, random);
  const picks = pickQuestions(pools, count, (a, b) => urgencyOf(known, a) - urgencyOf(known, b) || pools.get(a)!.answered - pools.get(b)!.answered || weakestFirst(a, b));

  const last = shuffle([...picks.keys()].filter((id) => picks.get(id)!.length > 1), random).slice(0, Math.floor([...picks.values()].flat().length / FINAL_ONE_IN)).map((id) => picks.get(id)!.pop()!);
  const mix = <T>(list: readonly T[]) => (mixed ? shuffle(list, random) : list);
  const groups = groupConcepts(mix(outline.categories).flatMap((c) => mix(c.concepts)).map((c) => c.id).filter((id) => picks.has(id)).sort((a, b) => soonest(known, a) - soonest(known, b)), (id) => sumOfMarks(picks.get(id)!));
  // Taken out of the cycle where the concept is new before any step is written, so nothing is asked twice.
  const again = groups.map((_, i) => shuffle(groups.slice(0, i).flat(), random).sort(weakestFirst).filter((id) => picks.get(id)!.length > 1).slice(0, RECALL_PER_CYCLE).map((id) => picks.get(id)!.pop()!));

  const question = (cycle: number, purpose: "new" | "recall" | "final") => (q: Question): Step => ({ kind: "question", cycle, questionId: q.id, purpose });
  const steps = groups.flatMap((group, i): Step[] => [
    ...group.flatMap((id) => picks.get(id)!).sort((a, b) => a.marks - b.marks).map(question(i + 1, "new")),
    ...again[i]!.map(question(i + 1, "recall")),
  ]);
  return { cycles: groups.length, steps: [...steps, ...last.map(question(groups.length + 1, "final"))] };
}

/** Each concept's questions, best first: those that haven't been answered, and different ideas before variations of the same one. Then what the student left out comes before what they wrote. */
function rankedPools(questions: readonly Question[], attempts: readonly Attempt[], known: Known, random: Random): Map<string, { ranked: Question[]; answered: number }> {
  const done = new Set(attempts.map((a) => a.questionId));
  return new Map([...Map.groupBy(questions, (q) => q.conceptId)].map(([id, pool]) => {
    const fresh = (q: Question) => Number(done.has(q.id)), fit = (q: Question) => fitOf(known, q), ideas = new Map<string, number>();
    const turns = shuffle(pool, random).sort((a, b) => fresh(a) - fresh(b) || fit(a) - fit(b)).map((q) => {
      const turn = ideas.get(q.ideaId) ?? 0;
      ideas.set(q.ideaId, turn + 1);
      return { q, turn };
    });
    return [id, { ranked: turns.sort((a, b) => fresh(a.q) - fresh(b.q) || a.turn - b.turn || fit(a.q) - fit(b.q)).map(({ q }) => q), answered: pool.filter((q) => done.has(q.id)).length / pool.length }];
  }));
}

/** Takes few enough concepts that each gets several questions. What the student left out when they wrote from memory goes first. Then come those with the most left to answer, and then the weakest, so that sessions work their way through the topic. */
function pickQuestions(pools: ReturnType<typeof rankedPools>, count: number, order: (a: string, b: string) => number): Map<string, Question[]> {
  const picks = new Map<string, Question[]>();
  let room = count;
  for (const id of [...pools.keys()].sort(order)) {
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

/** The questions a session asks on each idea, in the cycle where its concept is new. Those that come back later are there too, because the student has to have been taught them by then. */
function ideasByCycle(steps: readonly Step[], questions: readonly Question[]): Map<number, Map<string, Question[]>> {
  const bank = new Map(questions.map((q) => [q.id, q])), introduced = new Map<string, number>(), cycles = new Map<number, Map<string, Question[]>>();
  for (const step of steps) {
    const q = step.kind === "question" ? bank.get(step.questionId) : undefined;
    if (!q) continue;
    const cycle = introduced.get(q.conceptId) ?? step.cycle, ideas = cycles.get(cycle) ?? new Map<string, Question[]>();
    introduced.set(q.conceptId, cycle);
    ideas.set(q.ideaId, [...(ideas.get(q.ideaId) ?? []), q]);
    cycles.set(cycle, ideas);
  }
  return cycles;
}

/** The ideas a session asks about, in the order it teaches them. */
export const ideasIn = (steps: readonly Step[], questions: readonly Question[]): string[] => [...ideasByCycle(steps, questions).values()].flatMap((ideas) => [...ideas.keys()]);

/** Puts the cards that teach a cycle's questions before them. An idea that has no such card gets another one on its concept, for as long as there are any. */
export function dealCards(steps: readonly Step[], questions: readonly Question[], cards: readonly Card[], random: Random): Step[] {
  const lessons = new Map(cards.flatMap((c) => (c.ideaId ? [[c.ideaId, c] as const] : [])));
  const facts = Map.groupBy(shuffle(cards.filter((c) => !c.ideaId), random), (c) => c.conceptId);
  const dealt = new Map([...ideasByCycle(steps, questions)].map(([cycle, ideas]) => {
    // A concept's cards follow each other, whichever of its questions comes first.
    const byConcept = Map.groupBy([...ideas], ([, [q]]) => q!.conceptId);
    return [cycle, [...byConcept].flatMap(([concept, own]) => own.flatMap(([idea]) => lessons.get(idea) ?? facts.get(concept)?.pop() ?? []))] as const;
  }));
  return steps.flatMap((step, i) => (step.cycle === steps[i - 1]?.cycle ? [step] : [...(dealt.get(step.cycle) ?? []).map((card): Step => ({ kind: "card", cycle: step.cycle, cardId: card.id })), step]));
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
