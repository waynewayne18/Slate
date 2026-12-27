import { inUse, type Attempt, type OpenQuestion } from "@snow/shared";
import { Notice } from "../../ui/index.tsx";
import { MoreButton } from "../more/index.tsx";
import type { TabProps } from "../tabs.ts";

/** Offers new questions once a session would have to repeat some. A topic starts with a few on each concept, so this comes up sooner or later. */
export function RunningOut({ topic, reload, questions, attempts, count }: TabProps & { questions: readonly OpenQuestion[]; /** Every one the student has had in this topic. */ attempts: readonly Attempt[]; /** How many a session asks. */ count: number }) {
  const had = new Set(attempts.map((a) => a.questionId)), bank = inUse(questions), left = bank.filter((q) => !had.has(q.id)).length;
  if (left >= count) return null;
  return <Notice><div className="row"><span className="grow">{left ? `Only ${left} of the ${bank.length} questions in this topic ${left === 1 ? "is" : "are"} new to you, so the next session repeats some.` : `You've had all ${bank.length} questions in this topic, so the next session repeats them.`} Your AI can write new ones.</span><MoreButton topic={topic} reload={reload} what="questions" label="Add smart questions" /></div></Notice>;
}
