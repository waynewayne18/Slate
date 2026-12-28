import { useState } from "react";
import { inUse, type OpenQuestion } from "@snow/shared";
import { useApi } from "../../app/api-context.tsx";
import { formatCount } from "../../app/format.ts";
import { useLoad } from "../../app/use-load.ts";
import { Button } from "../../ui/index.tsx";
import { attemptsOf, outOf } from "../../ui/question/index.tsx";
import { SideList, type SideItem, type SideListState } from "../../ui/side-list/index.tsx";
import { MoreButton } from "../more/index.tsx";
import type { TabProps } from "../tabs.ts";
import { stopsIn, type Stop } from "./plan.ts";
import { Restart } from "./restart.tsx";
import type { Play, usePlay } from "../use-play.ts";

interface QuestionListProps extends TabProps { list: SideListState; questions: readonly OpenQuestion[]; play: Play; /** The step on screen. */ at: number; smart: ReturnType<typeof usePlay> }

/** Every question of the session, to go to any of them, and what can be done with all of them. */
export function QuestionList({ topic, reload, list, questions, play, at, smart }: QuestionListProps) {
  const api = useApi(), { session, busy } = play, [restarting, setRestarting] = useState(false);
  const attempts = useLoad(() => api.attempts(topic.id), session.id, session.attemptIds.length).data ?? [];
  const marks = new Map(attemptsOf(session, attempts).map((a) => [a.questionId, a]));
  const item = (round: string) => ({ at: place, number, questionId }: Stop): SideItem => {
    const id = String(place), mark = questionId ? marks.get(questionId) : undefined, answered = questionId !== undefined && Object.hasOwn(session.answers, questionId);
    if (number === undefined) return { id, icon: "flashcards", label: "", name: `${round}: flashcards` };
    return { id, label: number, name: `Question ${number}, ${mark ? outOf(mark) : answered ? "answered" : "not answered yet"}`, ...(answered ? { done: mark ? mark.awarded / mark.max : 1 } : {}) };
  };
  const rounds = stopsIn(session), on = rounds.flatMap((r) => r.stops).filter((stop) => stop.at <= at).at(-1)?.at;
  return <SideList list={list} title="Questions" current={String(on)} busy={busy} onGo={(id) => void smart.goTo(play, Number(id))} groups={rounds.map(({ name, stops }) => ({ id: name, name, items: stops.map(item(name)) }))}>
    <p className="soft small">{formatCount(inUse(questions).length, "question")} saved for this topic</p>
    <Button icon="shuffle" disabled={busy} onClick={() => setRestarting(true)}>Refresh questions</Button>
    <MoreButton topic={topic} reload={reload} what="questions" label="Add smart questions" />
    {restarting && <Restart total={inUse(questions).length} unmarked={Object.keys(session.answers).length - session.attemptIds.length} onRestart={() => smart.restart(session)} onClose={() => setRestarting(false)} />}
  </SideList>;
}
