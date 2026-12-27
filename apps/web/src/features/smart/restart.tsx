import { useAction } from "../../app/use-load.ts";
import { Button, Dialog } from "../../ui/index.tsx";
import { ProblemNotice } from "../../ui/question/index.tsx";
import { HowMany } from "./amount.tsx";

interface RestartProps { total: number; /** Answers in this session that still wait for a mark. */ unmarked: number; onRestart: () => Promise<void>; onClose: () => void }

/** Asks before a session is left for a new one, because its place is lost. */
export function Restart({ total, unmarked, onRestart, onClose }: RestartProps) {
  return <Dialog title="Refresh the questions?" onClose={onClose}>{(close) => <Form total={total} unmarked={unmarked} onRestart={onRestart} close={close} />}</Dialog>;
}

function Form({ total, unmarked, onRestart, close }: Omit<RestartProps, "onClose"> & { close: () => void }) {
  const restart = useAction(async () => { await onRestart(); close(); });
  return <>
    <p>You start again from the first question, in a new order. Questions you haven't answered yet come first, and new ones are included.</p>
    <p className="soft small">{unmarked ? `${unmarked === 1 ? "One answer hasn't" : `${unmarked} answers haven't`} been marked yet and won't be. Marks you already have stay in Progress.` : "Marks you already have stay in Progress."}</p>
    <HowMany total={total} />
    {restart.problem && <ProblemNotice problem={restart.problem} />}
    <div className="row"><Button look="primary" disabled={restart.busy} onClick={restart.run}>{restart.busy ? "Writing your flashcards" : "Refresh questions"}</Button><Button onClick={close}>Keep going</Button></div>
  </>;
}
