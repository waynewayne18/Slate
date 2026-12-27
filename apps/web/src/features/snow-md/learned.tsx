import { useEffect, useEffectEvent, useState } from "react";
import { useAction } from "../../app/use-load.ts";
import { Button, Dialog, Panel } from "../../ui/index.tsx";
import { ProblemNotice } from "../../ui/question/index.tsx";
import { Improving } from "../settings/improving.tsx";
import { useLearned } from "./use-learned.ts";

/** The lines that the agent added to snow.md by itself, each with a way to take it out again. */
export function LearnedLines({ onChanged }: { onChanged: () => void }) {
  const { lines = [], look, undo, seen } = useLearned();
  const arrive = useEffectEvent(() => { look().then(() => { seen(); onChanged(); }, () => undefined); });
  useEffect(() => { arrive(); }, []);
  const take = useAction(async (line: string) => { await undo(line); onChanged(); });
  if (!lines.length) return null;
  return <Panel title="Learned from your ratings">
    <p className="soft small">Your agent added these lines to your snow.md below. Undo any that you don't want and it won't come back.</p>
    {take.problem && <ProblemNotice problem={take.problem} />}
    <ul className="learned">{lines.toReversed().map(({ line, why }) => <li key={line}><div><q dir="auto">{line}</q><p className="soft small" dir="auto">{why}</p></div><Button aria-label={`Undo: ${line}`} title="Take this line out of snow.md" disabled={take.busy} onClick={() => void take.run(line)}>Undo</Button></li>)}</ul>
  </Panel>;
}

/** The same switches as in Settings. */
export function ImproveButton() {
  const [open, setOpen] = useState(false);
  return <>
    <Button icon="good" onClick={() => setOpen(true)}>How your agent improves</Button>
    {open && <Dialog wide title="How your agent improves" onClose={() => setOpen(false)}>{(close) => <><p className="soft">You'll find these in Settings too.</p><Improving /><div className="row"><Button look="primary" onClick={close}>Done</Button></div></>}</Dialog>}
  </>;
}
