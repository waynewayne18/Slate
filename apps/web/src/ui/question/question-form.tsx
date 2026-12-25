import { useId, type ReactNode } from "react";
import type { OpenQuestion } from "@slate/shared";
import { useKeys } from "../../app/use-keys.ts";
import { Button } from "../index.tsx";
import { Answer, letter } from "./answer.tsx";
import { Ask } from "./ask.tsx";
import { useDraft } from "./draft.ts";
import { ProblemNotice, type Problem } from "./problem.tsx";

interface QuestionFormProps {
  question: OpenQuestion;
  /** Where the answer is kept until the caller drops it, so a failed send or a change of tab loses nothing. */
  draft: string;
  note?: ReactNode;
  /** Whether the mark comes straight back. If not, sending only moves on. */
  marked: boolean;
  busy: boolean;
  problem?: Problem;
  onSend: (answer: string) => void;
}

/** One question to answer and send. Give it the question's id as its key. */
export function QuestionForm({ question, draft, note, marked, busy, problem, onSend }: QuestionFormProps) {
  const id = useId();
  const [answer, setAnswer] = useDraft(draft);
  const ready = answer.trim() !== "" && !busy;
  const send = () => { if (ready) onSend(answer); };
  const choose = (question.options ?? []).flatMap((_, i) => { const pick = () => { if (!busy) setAnswer(String(i)); }; return [[String(i + 1), pick], [letter(i).toLowerCase(), pick]]; });
  useKeys({ ...Object.fromEntries(choose), ...(question.options ? { Enter: send } : {}) });
  return <form className="stack" onSubmit={(e) => { e.preventDefault(); send(); }}>
    <Ask question={question} id={id} note={note} focus={!!question.options}><Answer question={question} askedBy={id} value={answer} onChange={setAnswer} locked={busy} onSend={send} autoFocus /></Ask>
    {problem && <ProblemNotice problem={problem} />}
    <div className="question-actions">
      {!busy && <><Button type="submit" look="primary" disabled={!ready}>{marked ? "Check my answer" : "Next"}</Button><Button look="quiet" onClick={() => onSend("")}>I don't know</Button></>}
      <div role="status">{busy && <Sending marked={marked} />}</div>
      {!busy && !question.options && <span className="question-hint small soft">Ctrl and Enter sends it</span>}
    </div>
  </form>;
}

/** It only appears when this takes long enough to notice, so a multiple choice answer doesn't flicker. */
const Sending = ({ marked }: { marked: boolean }) => <p className="sending"><span className="sending-blocks" aria-hidden="true"><i /><i /><i /></span>{marked ? <>Marking your answer. <span className="sending-slow soft">A long one can take half a minute.</span></> : "Saving your answer."}</p>;
