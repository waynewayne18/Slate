import type { Attempt, Mode, Progress } from "@slate/shared";
import { total, type Total } from "../../ui/question/marks.ts";

export type ConceptProgress = Progress["categories"][number]["concepts"][number];

/** An untried concept counts as 0.5 and each answer moves it part of the way to its mark, so it takes two good answers to be strong. */
const STRONG = 0.75, WEAK = 0.45;

/** How recent answers on a concept went, in words. */
export function standing({ answered, reviewed, mastery }: ConceptProgress): string {
  if (!answered) return reviewed ? "Not marked yet" : "Not started";
  return mastery >= STRONG ? "Strong" : mastery < WEAK ? "Weak" : "Getting there";
}

/** Concepts that have been tried and aren't strong, the weakest first. */
export const toWorkOn = ({ categories }: Pick<Progress, "categories">): ConceptProgress[] =>
  categories.flatMap((c) => c.concepts).filter((c) => c.answered && c.mastery < STRONG).sort((a, b) => a.mastery - b.mastery);

export interface Tally extends Total { label: string; answered: number; full: number }
const MODES: [Mode, string][] = [["smart", "Smart questions"], ["quickfire", "Quickfire"], ["test", "Tests"]];

/** Answers and marks for each way of studying, and for all of them together. */
export function tally(attempts: readonly Attempt[]): Tally[] {
  const count = (label: string, list: readonly Attempt[]): Tally => ({ label, answered: list.length, full: list.filter((a) => a.awarded === a.max).length, ...total(list) });
  return [...MODES.map(([mode, label]) => count(label, attempts.filter((a) => a.mode === mode))), count("All together", attempts)];
}
