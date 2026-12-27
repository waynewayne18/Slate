import { useRef, useState } from "react";
import type { Doubt } from "@slate/shared";
import { Button, Dialog } from "../../ui/index.tsx";
import { LONGEST_PURPOSE } from "./names.ts";

/** Asks what the material is for, when the AI can't tell. The answer is empty if the student would rather not say. */
export function AskPurpose({ doubt: { question, guesses }, onAnswer }: { doubt: Doubt; onAnswer: (purpose: string) => void }) {
  const [purpose, setPurpose] = useState(""), answer = useRef(""), field = useRef<HTMLInputElement>(null);
  return <Dialog title="What is this material for?" onClose={() => onAnswer(answer.current)}>{(close) => <form className="stack" onSubmit={(e) => { e.preventDefault(); answer.current = purpose; close(); }}>
    <p>{question}</p>
    <label className="labelled">Your answer<input ref={field} className="field" dir="auto" autoComplete="off" maxLength={LONGEST_PURPOSE} value={purpose} onChange={(e) => setPurpose(e.target.value)} /></label>
    {guesses.length > 0 && <div className="adder-guesses" role="group" aria-label="Likely answers">{guesses.map((guess) => <Button key={guess} aria-pressed={guess === purpose} onClick={() => { setPurpose(guess); field.current!.focus(); }}>{guess}</Button>)}</div>}
    <p className="soft small">It helps your AI write the right questions. You can change it later in Material.</p>
    <div className="row"><Button type="submit" look="primary" disabled={!purpose.trim()}>Use this</Button><Button onClick={close}>Skip</Button></div>
  </form>}</Dialog>;
}
