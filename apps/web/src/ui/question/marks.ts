import type { Attempt, OpenQuestion, Outline, Session, SessionMode } from "@slate/shared";
import { formatCount } from "../../app/format.ts";

export interface Total { awarded: number; max: number }

export const marks = (n: number) => formatCount(n, "mark");
/** "3 of 4 marks" */
export const outOf = ({ awarded, max }: Total) => `${awarded} of ${marks(max)}`;
export const percent = ({ awarded, max }: Total) => (max ? Math.round((awarded / max) * 100) : 0);
export const total = (list: readonly Total[]): Total => ({ awarded: list.reduce((n, t) => n + t.awarded, 0), max: list.reduce((n, t) => n + t.max, 0) });

/** In the order the topic is learned. Categories with nothing here are left out. */
export function byCategory(outline: Outline, questions: readonly OpenQuestion[], attempts: readonly Attempt[]): (Total & { id: string; name: string })[] {
  const categoryOf = new Map(questions.map((q) => [q.id, q.categoryId]));
  return outline.categories.flatMap(({ id, name }) => {
    const own = attempts.filter((a) => categoryOf.get(a.questionId) === id);
    return own.length ? [{ id, name, ...total(own) }] : [];
  });
}

/** The sessions that are over and got any marks, newest first. One that was left before its first mark has nothing to show. */
export const pastOf = (sessions: readonly Session[], mode: SessionMode) => sessions.filter((s) => s.mode === mode && s.finishedAt && s.attemptIds.length).sort((a, b) => b.finishedAt!.localeCompare(a.finishedAt!));

/** The marks a session has so far, in the order its questions were asked. */
export function attemptsOf(session: Session, attempts: readonly Attempt[]): Attempt[] {
  const own = new Set(session.attemptIds), byQuestion = new Map(attempts.filter((a) => own.has(a.id)).map((a) => [a.questionId, a]));
  return session.steps.flatMap((step) => (step.kind === "question" && byQuestion.get(step.questionId)) || []);
}
