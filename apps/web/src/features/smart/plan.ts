import { isAnswered, isDone } from "@slate/engine";
import type { Session, Step } from "@slate/shared";

type Plan = Pick<Session, "steps" | "cycles">;
type Path = Plan & Pick<Session, "answers" | "position">;
export interface MapCycle { name: string; steps: { kind: Step["kind"]; state: "done" | "now" | "ahead" }[] }

/** A session's steps in their cycles, as far as they are done. `now` is the one on screen. */
export function toMap(session: Path, now: number): MapCycle[] {
  const { steps, cycles } = session, map: MapCycle[] = [];
  steps.forEach((step, i) => {
    if (step.cycle !== steps[i - 1]?.cycle) map.push({ name: isFinal(step, cycles) ? "Final" : String(step.cycle), steps: [] });
    map.at(-1)!.steps.push({ kind: step.kind, state: isDone(session, i) ? "done" : i === now ? "now" : "ahead" });
  });
  return map;
}

/** The round after the last cycle, on everything so far. */
const isFinal = (step: Step, cycles: number) => step.cycle > cycles;
const nameOf = (step: Step, cycles: number) => (isFinal(step, cycles) ? "Final round" : `Cycle ${step.cycle}`);

/** Where a student can go in a session: every question by its number, and the first of each cycle's cards. */
export interface Stop { at: number; /** Cards have none. */ number?: number; questionId?: string }
export function stopsIn({ steps, cycles }: Plan): { name: string; stops: Stop[] }[] {
  const rounds: { name: string; stops: Stop[] }[] = [];
  let number = 0;
  steps.forEach((step, at) => {
    const first = step.cycle !== steps[at - 1]?.cycle;
    if (first) rounds.push({ name: nameOf(step, cycles), stops: [] });
    if (step.kind === "question") rounds.at(-1)!.stops.push({ at, number: ++number, questionId: step.questionId });
    else if (first) rounds.at(-1)!.stops.push({ at });
  });
  return rounds;
}

export const roundName = ({ steps, cycles }: Plan, at: number) => { const step = steps[at]; return !step ? "All done" : isFinal(step, cycles) ? nameOf(step, cycles) : `${nameOf(step, cycles)} of ${cycles}`; };
export const stepName = ({ steps }: Plan, at: number) => (at < steps.length ? `step ${at + 1} of ${steps.length}` : `${steps.length} of ${steps.length} steps`);

/** How many of the questions have an answer. */
export function answeredIn(session: Path): { answered: number; questions: number } {
  return { answered: session.steps.filter((_, i) => isAnswered(session, i)).length, questions: session.steps.filter((s) => s.kind === "question").length };
}

/** Where the step at `at` stands in its cycle, so that nobody takes the cards for the whole session. */
export function placeIn({ steps }: Plan, at: number): string {
  const step = steps[at]!, cycle = steps.filter((s) => s.cycle === step.cycle), alike = cycle.filter((s) => s.kind === step.kind);
  const place = `${alike.indexOf(step) + 1} of ${alike.length}`, questions = cycle.length - alike.length;
  return step.kind === "question" ? `Question ${place}` : `Flashcard ${place}, then ${questions} ${questions === 1 ? "question" : "questions"}`;
}

/** What the button after the step at `at` leads to, when `to` comes next. */
export function wayOn({ steps, cycles }: Plan, at: number, to = at + 1): string {
  const step = steps[at], next = steps[to];
  if (!step || !next) return "See your marks";
  if (to < at) return next.kind === "card" ? "Go back to what you skipped" : "Go back to a question you skipped";
  if (next.cycle !== step.cycle) return isFinal(next, cycles) ? "Start the final round" : `Start cycle ${next.cycle}`;
  if (next.kind === "card") return "Next card";
  return step.kind === "card" ? "On to the questions" : "Next question";
}

/** Why a question that isn't new has come up. */
export const whyAsked = (step: Step) => (step.kind !== "question" || step.purpose === "new" ? undefined : step.purpose === "recall" ? "From an earlier cycle" : "Anything from this session can come up now");
