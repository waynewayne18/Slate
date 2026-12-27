import { useEffect, useState } from "react";
import type { SlateMd } from "@slate/shared";
import { useApi } from "../../app/api-context.tsx";
import { useSuggestion } from "../../app/ratings.tsx";
import { useAction } from "../../app/use-load.ts";
import { Button, Dialog, Notice } from "../../ui/index.tsx";
import { ProblemNotice } from "../../ui/question/index.tsx";
import { Improving } from "../settings/improving.tsx";
import { withLine } from "./line.ts";
import { useSlateDraft } from "./use-draft.ts";

/** A line that the agent thinks would help, for the student to add or turn down. */
export function Suggested({ onSaved }: { onSaved: (saved: SlateMd) => void }) {
  const api = useApi(), [suggestion, setSuggestion] = useSuggestion(), [, setDraft] = useSlateDraft();
  useEffect(() => { api.suggestion().then(setSuggestion, () => undefined); }, [api, setSuggestion]);
  const answer = useAction(async (accept: boolean) => {
    const saved = await api.settleSuggestion(accept);
    if (accept && suggestion) setDraft((draft) => (draft === null ? null : withLine(draft, suggestion.line)));
    setSuggestion(null);
    onSaved(saved);
  });
  if (!suggestion) return null;
  return <Notice><div className="suggested">
    <p><strong>Your agent suggests a line for slate.md.</strong> <span dir="auto">{suggestion.why}</span></p>
    <q dir="auto">{suggestion.line}</q>
    {answer.problem && <ProblemNotice problem={answer.problem} />}
    <div className="row"><Button look="primary" disabled={answer.busy} onClick={() => void answer.run(true)}>{answer.busy ? "Saving" : "Add it"}</Button><Button disabled={answer.busy} onClick={() => void answer.run(false)}>No thanks</Button></div>
  </div></Notice>;
}

/** The same switches as in Settings. */
export function ImproveButton() {
  const [open, setOpen] = useState(false);
  return <>
    <Button icon="good" onClick={() => setOpen(true)}>How your agent improves</Button>
    {open && <Dialog wide title="How your agent improves" onClose={() => setOpen(false)}>{(close) => <><p className="soft">You'll find these in Settings too.</p><Improving /><div className="row"><Button look="primary" onClick={close}>Done</Button></div></>}</Dialog>}
  </>;
}
