import { useKeys } from "../../app/use-keys.ts";
import { Button } from "../index.tsx";
import { ProblemNotice, type Problem } from "./problem.tsx";

/** The way on from a mark, which Enter presses too. */
export function Onward({ label, busy, problem, onGo }: { label: string; busy: boolean; problem?: Problem; onGo: () => void }) {
  useKeys({ Enter: busy ? undefined : onGo });
  return <>
    {problem && <ProblemNotice problem={problem} />}
    <div className="question-actions"><Button look="primary" disabled={busy} onClick={onGo}>{problem ? "Try again" : label}</Button></div>
  </>;
}
