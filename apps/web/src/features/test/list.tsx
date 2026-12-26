import { useState } from "react";
import { useAction } from "../../app/use-load.ts";
import { Button, Dialog } from "../../ui/index.tsx";
import { ProblemNotice } from "../../ui/question/index.tsx";
import { SideList, type SideListState } from "../../ui/side-list/index.tsx";
import { MoreButton } from "../more/index.tsx";
import type { TabProps } from "../tabs.ts";

export interface PaperItem { number: number; answered: boolean; flagged: boolean }

interface QuestionListProps extends TabProps { list: SideListState; items: readonly PaperItem[]; /** The question the student was last at. */ current: number; timed: boolean; onGo: (number: number) => void; onRestart: () => Promise<void> }

/** Every question by number: filled in once it has an answer, with a flag on those to come back to. */
export function QuestionList({ topic, reload, list, items, current, timed, onGo, onRestart }: QuestionListProps) {
  const [restarting, setRestarting] = useState(false);
  const named = items.map(({ number, answered, flagged }) => ({ id: String(number), label: number, flagged, name: `Question ${number}, ${answered ? "answered" : "blank"}${flagged ? ", flagged" : ""}`, ...(answered ? { done: 1 } : {}) }));
  return <SideList list={list} title="Questions" current={String(current)} groups={[{ id: "all", items: named }]} onGo={(id) => onGo(Number(id))}>
    <Button icon="shuffle" onClick={() => setRestarting(true)}>Refresh questions</Button>
    <MoreButton topic={topic} reload={reload} what="questions" />
    {restarting && <Dialog title="Start a new paper?" onClose={() => setRestarting(false)}>{(close) => <Restart timed={timed} onRestart={onRestart} close={close} />}</Dialog>}
  </SideList>;
}

function Restart({ timed, onRestart, close }: { timed: boolean; onRestart: () => Promise<void>; close: () => void }) {
  const restart = useAction(async () => { await onRestart(); close(); });
  return <>
    <p>You get other questions in a new order, with any new ones included.{timed && " The clock starts again too."}</p>
    <p className="soft small">This paper won't be marked, and its answers are lost.</p>
    {restart.problem && <ProblemNotice problem={restart.problem} />}
    <div className="row"><Button look="primary" disabled={restart.busy} onClick={restart.run}>Refresh questions</Button><Button onClick={close}>Keep working</Button></div>
  </>;
}
