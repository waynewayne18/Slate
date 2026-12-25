import { SlateError, type Attempt, type Session } from "@slate/shared";
import { useApi } from "../../app/api-context.tsx";
import { useKept } from "../../app/use-kept.ts";
import { attemptsOf, dropDraft, problemOf, type Problem } from "../../ui/question/index.tsx";

/** What a session is showing. */
interface Shown {
  session: Session;
  /** The mark of the step before this one, until the student moves on from it. */
  result?: Attempt;
  /** Every mark, once the session is over. */
  marked?: Attempt[];
}
export interface Play extends Shown { busy: boolean; problem?: Problem }

export const draftOf = (session: Session, questionId: string) => `${session.id}/${questionId}`;

/** A smart session in progress. It goes on when the student changes tab, so an answer that is being marked still gets its mark. */
export function usePlay(topic: string) {
  const api = useApi();
  const [play, setPlay] = useKept<Play | undefined>(`smart/${topic}`, undefined);

  /** Puts a step on screen, or has the session marked once there are none left. */
  const show = (next: Shown) => {
    const { session, result, marked } = next, { steps, position } = session;
    setPlay({ ...next, busy: false });
    // What was typed for a step isn't needed once it is done, whichever window or visit did it.
    steps.slice(0, position).forEach((step) => { if (step.kind === "question") dropDraft(draftOf(session, step.questionId)); });
    if (!result && !marked && position === steps.length) void finish(session);
  };
  /** Leaves the screen as it is while `work` runs, and if it fails. */
  const run = async (from: Shown, work: () => Promise<Shown>) => {
    setPlay({ ...from, busy: true, problem: undefined });
    try { show(await work()); } catch (error) {
      const now = error instanceof SlateError && error.kind === "conflict" ? await catchUp(from.session).catch(() => undefined) : undefined;
      if (now) show(now); else setPlay({ ...from, busy: false, problem: problemOf(error) });
    }
  };
  /** The step was already done, in another window or by a request that outlived a refresh. Its mark is still worth seeing. */
  const catchUp = async (before: Session): Promise<Shown | undefined> => {
    const [sessions, attempts] = await Promise.all([api.sessions(topic), api.attempts(topic)]);
    const session = sessions.find((s) => s.id === before.id), step = before.steps[before.position];
    if (!session) return undefined;
    if (session.finishedAt) return { session, marked: attemptsOf(session, attempts) };
    if (session.position <= before.position) return undefined;
    const result = session.position === before.position + 1 && step?.kind === "question" ? attemptsOf(session, attempts).find((a) => a.questionId === step.questionId) : undefined;
    return { session, result };
  };
  const finish = (session: Session) => run({ session }, async () => {
    const done = await api.finishSession(topic, session.id);
    return { session: done.session, marked: done.attempts };
  });

  return {
    play, show, finish,
    begin: async () => show({ session: await api.startSession(topic, "smart") }),
    /** Finishes the step on screen. A question needs an answer, which may be empty. */
    complete: (from: Play, answer?: string) => run({ session: from.session }, async () => {
      const { session, attempt } = await api.advance(topic, from.session.id, from.session.position, answer);
      return { session, result: attempt };
    }),
    /** Passes over the cards that are left before the next question. */
    skipCards: (from: Play) => run({ session: from.session }, async () => ({ session: await api.skipCards(topic, from.session.id, from.session.position) })),
  };
}
