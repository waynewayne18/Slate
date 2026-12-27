import { SlateError, type Attempt, type Session, type SessionOptions } from "@slate/shared";
import { useApi } from "../../app/api-context.tsx";
import { useSettings } from "../../app/settings.tsx";
import { useKept } from "../../app/use-kept.ts";
import { attemptsOf, dropDraft, keepDraft, problemOf, readDraft, type Problem } from "../../ui/question/index.tsx";

/** A mark that is on screen instead of the step the session is at. */
interface Seen {
  /** The place of its question in the session. */
  at: number;
  attempt: Attempt;
  /** The student went back to it, so it isn't news. */
  again?: boolean;
}
/** What a session is showing. */
interface Shown {
  session: Session;
  /** Until the student moves on from it. */
  result?: Seen | undefined;
  /** Every mark, once the session is over. */
  marked?: Attempt[];
}
export interface Play extends Shown { busy: boolean; problem?: Problem }

export const draftOf = (session: Session, questionId: string) => `${session.id}/${questionId}`;

/** A smart session in progress. It goes on when the student changes tab, so an answer that is being marked still gets its mark. */
export function usePlay(topic: string) {
  const api = useApi(), { settings: { smartQuestions } } = useSettings();
  const [play, setPlay] = useKept<Play | undefined>(`smart/${topic}`, undefined);

  /** Puts a step on screen, or has the session marked once there are none left. */
  const show = (next: Shown) => {
    const { session, result, marked } = next, { steps, position, answers } = session;
    setPlay({ ...next, busy: false });
    // What was typed for a question isn't needed once it is answered, whichever window or visit did it, unless the student has gone back to change it.
    steps.forEach((step, i) => { if (step.kind === "question" && i !== position && Object.hasOwn(answers, step.questionId)) dropDraft(draftOf(session, step.questionId)); });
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
    const session = sessions.find((s) => s.id === before.id), at = before.position, step = before.steps[at];
    if (!session) return undefined;
    if (session.finishedAt) return { session, marked: attemptsOf(session, attempts) };
    if (session.position === at) return undefined;
    const attempt = step?.kind === "question" ? attemptsOf(session, attempts).find((a) => a.questionId === step.questionId) : undefined;
    return { session, result: attempt && { at, attempt } };
  };
  const finish = (session: Session) => run({ session }, async () => {
    const done = await api.finishSession(topic, session.id);
    return { session: done.session, marked: done.attempts };
  });
  const start = async (options: SessionOptions) => show({ session: await api.startSession(topic, "smart", { questions: smartQuestions, ...options }) });

  return {
    play, show, finish,
    begin: () => start({}),
    /** Leaves this session for a new one, with the questions in another order. */
    restart: async (from: Session) => {
      await start({ restart: true });
      from.steps.forEach((step) => { if (step.kind === "question") dropDraft(draftOf(from, step.questionId)); });
    },
    /** Finishes the step on screen. A question needs an answer, which may be empty. */
    complete: (from: Play, answer?: string) => run({ session: from.session }, async () => {
      const at = from.session.position, { session, attempt } = await api.advance(topic, from.session.id, at, answer);
      return { session, result: attempt && { at, attempt } };
    }),
    /** Goes to any step. A question that has its mark shows it, and any other can be answered. */
    goTo: (from: Play, at: number) => run(from, async () => {
      const { session } = from, step = session.steps[at];
      const attempt = step?.kind === "question" && session.attemptIds.length ? attemptsOf(session, await api.attempts(topic)).find((a) => a.questionId === step.questionId) : undefined;
      if (attempt) return { session, result: { at, attempt, again: true } };
      const before = step?.kind === "question" ? session.answers[step.questionId] : undefined;
      if (step?.kind === "question" && before && !readDraft(draftOf(session, step.questionId))) keepDraft(draftOf(session, step.questionId), before);
      return { session: at === session.position ? session : await api.goToStep(topic, session.id, at) };
    }),
  };
}
