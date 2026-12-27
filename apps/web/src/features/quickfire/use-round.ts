import { useEffect, useEffectEvent } from "react";
import type { Attempt, OpenQuestion, QuickfireFrom } from "@snow/shared";
import { useApi } from "../../app/api-context.tsx";
import { problemOf, type Problem } from "../../app/problem.ts";
import { useSettings } from "../../app/settings.tsx";
import { stored, useKept } from "../../app/use-kept.ts";
import { dropDraft, type Total } from "../../ui/question/index.tsx";

interface Round {
  /** Null when there is nothing to ask yet. */
  question?: OpenQuestion | null;
  result?: Attempt | undefined;
  /** The question after this one. */
  upcoming?: Promise<OpenQuestion | null> | undefined;
  busy: boolean;
  problem?: Problem | undefined;
  /** The marks of this sitting so far. */
  run: Total[];
}
const START: Round = { busy: false, run: [] };

/** The question on screen and the run so far. A change of tab keeps them, and a mark that is still being given arrives all the same. */
export function useRound(topic: string) {
  const api = useApi(), { settings: { quickfireFrom }, change: changeSettings } = useSettings();
  const [round, setRound] = useKept(`quickfire/${topic}`, START);
  const change = (patch: Partial<Round>) => setRound((r) => ({ ...r, ...patch }));
  const unanswered = `quickfire-at/${topic}`;

  const fetchNext = async (from = quickfireFrom) => {
    const question = await api.quickfire(topic, from);
    // It may have been started once and left, and it should come up blank.
    if (question) dropDraft(question.id);
    return question;
  };
  /** The question that was on screen when Snow Study was closed, with what was typed. If there is none, a new one. */
  const resume = async () => {
    const id = stored.get(unanswered, "");
    return (id && (await api.questions(topic)).find((q) => q.id === id)) || fetchNext();
  };
  const show = async (coming: Promise<OpenQuestion | null>) => {
    change({ busy: true, problem: undefined, upcoming: undefined });
    try {
      const question = await coming;
      stored.set(unanswered, question?.id ?? "", "");
      change({ question, result: undefined, busy: false });
    } catch (error) { change({ busy: false, problem: problemOf(error) }); }
  };
  const send = async (question: OpenQuestion, answer: string) => {
    change({ busy: true, problem: undefined });
    try {
      const result = await api.answerQuickfire(topic, question.id, answer);
      dropDraft(question.id); stored.set(unanswered, "", "");
      // Asked for only now that the mark is saved, so the choice takes this answer into account.
      const upcoming = fetchNext();
      upcoming.catch(() => { /* `show` meets the same failure and reports it */ });
      setRound((r) => ({ ...r, busy: false, result, upcoming, run: [...r.run, result] }));
    } catch (error) { change({ busy: false, problem: problemOf(error) }); }
  };
  const start = () => show(resume());
  const arrive = useEffectEvent(() => { if (!round.question && !round.busy) void start(); });
  useEffect(() => { arrive(); }, []);
  return {
    ...round, start, send, from: quickfireFrom,
    next: () => show(round.upcoming ?? fetchNext()),
    /** Puts one question on screen, to answer it whether or not it came up before. */
    goTo: (question: OpenQuestion) => show(Promise.resolve(question)),
    /** Starts the run again, and picks from whatever the topic has by now. */
    refresh: () => { change({ run: [] }); return show(fetchNext()); },
    /** A mark on screen stays there, and only what comes after it changes. */
    choose: (from: QuickfireFrom) => {
      changeSettings({ quickfireFrom: from });
      if (round.busy) return;
      if (round.result) change({ upcoming: fetchNext(from) }); else void show(fetchNext(from));
    },
  };
}
