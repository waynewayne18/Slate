import type { Session } from "@slate/shared";
import { useApi } from "../../app/api-context.tsx";
import { useLoad, useRepeat } from "../../app/use-load.ts";
import { Blocks, Button, Creature, Page } from "../index.tsx";
import { ProblemNotice, type Problem } from "./problem.tsx";

const LOOK_MS = 1200;

/** While a whole session is being marked. Each mark is saved as it is given, so counting them says how far it has got. */
export function MarkingSession({ topic, session, problem, onAgain }: { topic: { id: string; name: string }; session: Session; problem?: Problem; onAgain: () => void }) {
  const api = useApi();
  const attempts = useLoad(() => api.attempts(topic.id), session.id, problem);
  useRepeat(attempts.reload, LOOK_MS, !problem);
  const asked = new Set(session.steps.flatMap((step) => (step.kind === "question" ? [step.questionId] : [])));
  const marked = new Set(attempts.data?.filter((a) => a.mode === session.mode && a.at >= session.startedAt && asked.has(a.questionId)).map((a) => a.questionId));
  if (problem) return <Page title="Marking has stopped" focus><ProblemNotice problem={{ ...problem, message: `${problem.message} Your answers are safe, and ${marked.size} of ${asked.size} are marked.` }}><Button look="primary" onClick={onAgain}>Carry on marking</Button></ProblemNotice></Page>;
  return <Page title="Marking your answers" focus><div className="marking-session">
    <Creature name={topic.name} fill={marked.size / asked.size} size={96} motion="idle" />
    <Blocks value={marked.size} max={asked.size} count={24} label={`${marked.size} of ${asked.size} marked`} />
    <p className="soft">{marked.size} of {asked.size} marked. This can take a minute or two, and you can leave this page.</p>
  </div></Page>;
}
