import { useApi } from "../../app/api-context.tsx";
import { Link } from "../../app/router.tsx";
import { useLoad } from "../../app/use-load.ts";
import { Await, Button, Empty, Loading, Page } from "../../ui/index.tsx";
import { Onward, ProblemNotice, QuestionForm, QuestionPage, Result } from "../../ui/question/index.tsx";
import { NotReady } from "../not-ready.tsx";
import type { TabProps } from "../tabs.ts";
import { Run } from "./run.tsx";
import { useRound } from "./use-round.ts";
import "./quickfire.css";

/** One question after another until the student stops. */
export function Quickfire({ topic, reload }: TabProps) {
  const { question, result, busy, problem, run, start, send, next } = useRound(topic.id);
  if (question === null && !busy) return <Locked topic={topic} reload={reload} />;
  return <QuestionPage title="Quickfire">
    {run.length ? <Run run={run} /> : <p className="soft">Questions on what you've covered in smart questions. What you find hard comes up more often.</p>}
    {!question ? problem ? <ProblemNotice problem={problem}><Button onClick={start}>Try again</Button></ProblemNotice> : <Loading />
      : result ? <div className="stack"><Result question={question} attempt={result} justMarked={topic.name} /><Onward label="Next question" busy={busy} problem={problem} onGo={next} /></div>
      : <QuestionForm key={question.id} question={question} draft={question.id} marked busy={busy} problem={problem} onSend={(answer) => send(question, answer)} />}
  </QuestionPage>;
}

function Locked({ topic, reload }: TabProps) {
  const api = useApi();
  const questions = useLoad(() => api.questions(topic.id), topic.id, topic.made.questions);
  return <Page title="Quickfire"><Await load={questions}>{(ready) => ready.length === 0 ? <NotReady topic={topic} reload={reload} what="questions" />
    : <Empty creature={topic.name} title="Nothing to go over yet"><p>Quickfire asks about what you've covered in smart questions, so answer a few there first.</p><Link className="btn primary" to={{ screen: "topic", topic: topic.id, tab: "smart" }}>Go to smart questions</Link></Empty>}</Await></Page>;
}
