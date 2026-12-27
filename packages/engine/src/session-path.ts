import type { Session } from "@slate/shared";

type Path = Pick<Session, "steps" | "answers">;

/** A session's questions can be answered in any order. These say what is done and where to go next. */
export function isAnswered({ steps, answers }: Path, at: number): boolean {
  const step = steps[at];
  return step?.kind === "question" && Object.hasOwn(answers, step.questionId);
}

/** The first question after the cards at `at`. */
function questionAfter({ steps }: Path, at: number): number {
  const next = steps.findIndex((step, i) => i > at && step.kind === "question");
  return next < 0 ? steps.length : next;
}

/** A card is done once the student has gone on to the questions after it. */
export function isDone(session: Path & Pick<Session, "position">, at: number): boolean {
  if (session.steps[at]?.kind !== "card") return isAnswered(session, at);
  const question = questionAfter(session, at);
  return isAnswered(session, question) || (session.position > at && session.position <= question);
}

/** The next step that isn't done. Whatever was jumped over comes after the rest, and the end of the list means that nothing is left. */
export function nextStep(session: Path, after: number): number {
  const left = session.steps.flatMap((step, i) => (isAnswered(session, step.kind === "card" ? questionAfter(session, i) : i) ? [] : [i]));
  return left.find((i) => i > after) ?? left.find((i) => i < after) ?? session.steps.length;
}
