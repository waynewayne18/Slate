import type { CSSProperties, KeyboardEvent } from "react";
import type { OpenQuestion } from "@slate/shared";
import { Prose } from "../prose.tsx";

export const letter = (option: number) => String.fromCharCode(65 + option);

interface AnswerProps {
  question: OpenQuestion;
  /** The id of the question's text, which also keeps the options of two questions apart. */
  askedBy: string;
  /** Multiple choice: the option's position. Written: the text. */
  value: string;
  onChange: (value: string) => void;
  /** It can still be read, but not changed. */
  locked?: boolean;
  /** Ctrl or Cmd with Enter. */
  onSend?: () => void;
  autoFocus?: boolean;
}

/** The options, or a box to write in. */
export function Answer(props: AnswerProps) { return props.question.options ? <Options {...props} options={props.question.options} /> : <Written {...props} />; }

function Options({ options, askedBy, value, onChange, locked = false }: AnswerProps & { options: string[] }) {
  return <div className="options" role="radiogroup" aria-labelledby={askedBy}>
    {options.map((text, i) => <label key={i} className="option notched">
      <input type="radio" name={askedBy} disabled={locked} checked={value === String(i)} onChange={() => onChange(String(i))} />
      <b>{letter(i)}</b><Prose text={text} />
    </label>)}
  </div>;
}

function Written({ question, askedBy, value, onChange, locked, onSend, autoFocus }: AnswerProps) {
  const press = (e: KeyboardEvent) => { if (onSend && e.key === "Enter" && (e.ctrlKey || e.metaKey) && !e.repeat) { e.preventDefault(); onSend(); } };
  return <textarea className="field written" style={{ "--rows": Math.min(12, 3 + question.marks) } as CSSProperties} aria-labelledby={askedBy} dir="auto" value={value} readOnly={locked} autoFocus={autoFocus} onChange={(e) => onChange(e.target.value)} onKeyDown={press} />;
}
