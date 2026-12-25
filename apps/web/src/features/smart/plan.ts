import type { Session, Step } from "@slate/shared";

type Plan = Pick<Session, "steps" | "cycles">;
export interface MapCycle { name: string; steps: { kind: Step["kind"]; state: "done" | "now" | "ahead" }[] }

/** A session's steps in their cycles. The first `done` are finished, and `now` is the one on screen. */
export function toMap({ steps, cycles }: Plan, done: number, now: number): MapCycle[] {
  const map: MapCycle[] = [];
  steps.forEach((step, i) => {
    if (step.cycle !== steps[i - 1]?.cycle) map.push({ name: isFinal(step, cycles) ? "Final" : String(step.cycle), steps: [] });
    map.at(-1)!.steps.push({ kind: step.kind, state: i < done ? "done" : i === now ? "now" : "ahead" });
  });
  return map;
}

/** The round after the last cycle, on everything so far. */
const isFinal = (step: Step, cycles: number) => step.cycle > cycles;

export const roundName = ({ steps, cycles }: Plan, at: number) => { const step = steps[at]; return !step ? "All done" : isFinal(step, cycles) ? "Final round" : `Cycle ${step.cycle} of ${cycles}`; };
export const stepName = ({ steps }: Plan, at: number) => (at < steps.length ? `step ${at + 1} of ${steps.length}` : `${steps.length} of ${steps.length} steps`);

/** Where the step at `at` stands in its cycle, so that nobody takes the cards for the whole session. */
export function placeIn({ steps }: Plan, at: number): string {
  const step = steps[at]!, cycle = steps.filter((s) => s.cycle === step.cycle), alike = cycle.filter((s) => s.kind === step.kind);
  const place = `${alike.indexOf(step) + 1} of ${alike.length}`, questions = cycle.length - alike.length;
  return step.kind === "question" ? `Question ${place}` : `Flashcard ${place}, then ${questions} ${questions === 1 ? "question" : "questions"}`;
}

/** What the button after the step at `at` leads to. */
export function wayOn({ steps, cycles }: Plan, at: number): string {
  const step = steps[at], next = steps[at + 1];
  if (!step || !next) return "See your marks";
  if (next.cycle !== step.cycle) return isFinal(next, cycles) ? "Start the final round" : `Start cycle ${next.cycle}`;
  if (next.kind === "card") return "Next card";
  return step.kind === "card" ? "On to the questions" : "Next question";
}

/** Why a question that isn't new has come up. */
export const whyAsked = (step: Step) => (step.kind !== "question" || step.purpose === "new" ? undefined : step.purpose === "recall" ? "From an earlier cycle" : "Anything from this session can come up now");
