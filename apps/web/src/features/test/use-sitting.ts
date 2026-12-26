import { useMemo } from "react";
import { SlateError, type Api, type Attempt, type Session } from "@slate/shared";
import { useApi } from "../../app/api-context.tsx";
import { stored, useKept, type Change } from "../../app/use-kept.ts";
import { attemptsOf, dropDraft, keepDraft, problemOf, readDraft, type Problem } from "../../ui/question/index.tsx";
import { Saver, type SaveState } from "./saver.ts";

/** A test paper that is being written, marked or looked at. */
export interface Sitting {
  session: Session;
  answers: Record<string, string>;
  saving: SaveState;
  handedIn: boolean;
  /** Every mark, once there are any to show. */
  marked?: Attempt[];
  problem?: Problem;
}

const draftOf = (session: Session, questionId: string) => `${session.id}/${questionId}`;
/** Remembers across a refresh that a paper was handed in, because its marking can take minutes. */
const handedInKey = (session: Session) => `handed-in/${session.id}`;
/** The questions to come back to, by id. */
export const flagsKey = (session: Session) => `flagged/${session.id}`;
export const NO_FLAGS: string[] = [];
/** The number of the question the student was last at. */
export const placeKey = (session: Session) => `last-at/${session.id}`;
/** None of it matters once the paper is marked. */
const forget = (session: Session) => {
  questionsOn(session).forEach((id) => dropDraft(draftOf(session, id)));
  stored.set(handedInKey(session), false, false); stored.set(flagsKey(session), NO_FLAGS, NO_FLAGS); stored.set(placeKey(session), 0, 0);
};
export const questionsOn = (session: Session) => session.steps.flatMap((step) => (step.kind === "question" ? [step.questionId] : []));

const savers = new Map<string, Saver>();

/** Everything a student can do with a paper. Saving and marking go on when they change tab. */
function actionsFor(api: Api, topic: string, setSitting: Change<Sitting | undefined>) {
  const change = (session: Session, patch: Partial<Sitting>) => setSitting((now) => (now?.session.id === session.id ? { ...now, ...patch } : now));

  const saverFor = (session: Session): Saver => {
    const saver = savers.get(session.id) ?? new Saver((id, answer) => api.saveAnswer(topic, session.id, id, answer), {
      onState: (saving) => change(session, { saving }),
      onSaved: (id) => dropDraft(draftOf(session, id)),
      onRefused: () => void handIn(session),
    });
    savers.set(session.id, saver);
    return saver;
  };

  const showMarks = (session: Session, marked: Attempt[]) => {
    forget(session);
    setSitting({ session, answers: session.answers, saving: "saved", handedIn: true, marked });
  };
  /** Marks the paper, or carries on marking it. */
  const handIn = async (session: Session) => {
    stored.set(handedInKey(session), true, false);
    change(session, { handedIn: true, problem: undefined });
    try {
      await saverFor(session).flush();
      const done = await api.finishSession(topic, session.id);
      showMarks(done.session, done.attempts);
    } catch (error) {
      const finished = error instanceof SlateError && error.kind === "conflict" ? await alreadyMarked(session).catch(() => undefined) : undefined;
      if (finished) showMarks(finished, attemptsOf(finished, await api.attempts(topic))); else change(session, { problem: problemOf(error) });
    }
  };
  /** Another window, or a request that outlived a refresh, may have got there first. */
  const alreadyMarked = async ({ id }: Session) => (await api.sessions(topic)).find((s) => s.id === id && s.finishedAt);

  /** Puts a paper on screen with what was typed but never saved. One that was handed in, or whose time has run out, goes to be marked. */
  const open = (session: Session) => {
    const unsaved = questionsOn(session).flatMap((id): [string, string][] => { const draft = readDraft(draftOf(session, id)); return draft ? [[id, draft]] : []; });
    setSitting({ session, answers: { ...session.answers, ...Object.fromEntries(unsaved) }, saving: "saved", handedIn: false });
    unsaved.forEach(([id, answer]) => saverFor(session).change(id, answer));
    if (stored.get(handedInKey(session), false) || session.attemptIds.length || (session.endsAt && Date.parse(session.endsAt) <= Date.now())) void handIn(session);
  };

  return {
    open, showMarks, handIn,
    begin: async (minutes?: number) => open(await api.startSession(topic, "test", minutes ? { minutes } : {})),
    /** Leaves this paper for another, with as much time as it had. */
    restart: async (session: Session) => {
      const { startedAt, endsAt } = session, minutes = endsAt && (Date.parse(endsAt) - Date.parse(startedAt)) / 60_000;
      // Nothing may be saved to the old one any more.
      await saverFor(session).flush();
      const next = await api.startSession(topic, "test", { restart: true, ...(minutes ? { minutes } : {}) });
      forget(session);
      open(next);
    },
    answer: (session: Session, questionId: string, answer: string) => {
      setSitting((now) => now && { ...now, answers: { ...now.answers, [questionId]: answer } });
      keepDraft(draftOf(session, questionId), answer);
      saverFor(session).change(questionId, answer);
    },
    /** Saves without waiting for the typing to pause, for when the student leaves. */
    saveNow: (session: Session) => { saverFor(session).flush().catch(() => { /* It keeps trying. */ }); },
    close: () => setSitting(undefined),
  };
}
export type SittingActions = ReturnType<typeof actionsFor>;

/** The paper on screen, if there is one, and what can be done with it. */
export function useSitting(topic: string): { sitting: Sitting | undefined; test: SittingActions } {
  const api = useApi();
  const [sitting, setSitting] = useKept<Sitting | undefined>(`test/${topic}`, undefined);
  return { sitting, test: useMemo(() => actionsFor(api, topic, setSitting), [api, topic, setSitting]) };
}
