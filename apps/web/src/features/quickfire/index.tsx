import type { QuickfireFrom } from "@slate/shared";
import { useApi } from "../../app/api-context.tsx";
import { Link } from "../../app/router.tsx";
import { useLoad } from "../../app/use-load.ts";
import { Await, Button, Choice, Empty, Loading, Page } from "../../ui/index.tsx";
import { Onward, ProblemNotice, QuestionForm, QuestionPage, Result } from "../../ui/question/index.tsx";
import { SideListButton, useSideList } from "../../ui/side-list/index.tsx";
import { MoreNews } from "../more/index.tsx";
import { NotReady } from "../not-ready.tsx";
import type { TabProps } from "../tabs.ts";
import { QuestionList } from "./list.tsx";
import { Run } from "./run.tsx";
import { useRound } from "./use-round.ts";
import "./quickfire.css";

const FROM = [{ value: "covered", label: "What I've covered" }, { value: "all", label: "The whole topic" }] as const;

/** One question after another until the student stops. */
export function Quickfire({ topic, reload }: TabProps) {
  const round = useRound(topic.id), list = useSideList();
  const { question, result, busy, problem, run, from, start, send, next, choose } = round;
  if (question === null && !busy) return <Locked topic={topic} reload={reload} from={from} onAll={() => choose("all")} />;
  return <>
    <QuestionPage title="Quickfire" actions={<SideListButton list={list}>All questions</SideListButton>}>
      <MoreNews topic={topic} reload={reload} />
      <Choice legend="Ask me about" options={FROM} value={from} onChange={choose} />
      {run.length ? <Run run={run} /> : <p className="soft">{from === "all" ? "Questions on everything in this topic." : "Questions on what you've covered in smart questions."} What you find hard comes up more often.</p>}
      {!question ? problem ? <ProblemNotice problem={problem}><Button onClick={start}>Try again</Button></ProblemNotice> : <Loading />
        : result ? <div className="stack"><Result question={question} attempt={result} justMarked={topic.name} /><Onward label="Next question" busy={busy} problem={problem} onGo={next} /></div>
        : <QuestionForm key={question.id} question={question} draft={question.id} marked busy={busy} problem={problem} onSend={(answer) => send(question, answer)} />}
    </QuestionPage>
    <QuestionList topic={topic} reload={reload} list={list} round={round} />
  </>;
}

function Locked({ topic, reload, from, onAll }: TabProps & { from: QuickfireFrom; onAll: () => void }) {
  const api = useApi();
  const questions = useLoad(() => api.questions(topic.id), topic.id, topic.made.questions);
  return <Page title="Quickfire"><Await load={questions}>{(ready) => ready.length === 0 ? <NotReady topic={topic} reload={reload} what="questions" />
    : <Empty creature={topic.name} title="Nothing to go over yet"><p>{from === "all" ? "Questions have been written since you opened this tab." : "Quickfire is set to ask only about what you've covered in smart questions, and that is nothing so far."}</p>
      <div className="row"><Button look="primary" onClick={onAll}>Ask about the whole topic</Button><Link className="btn" to={{ screen: "topic", topic: topic.id, tab: "smart" }}>Go to smart questions</Link></div></Empty>}</Await></Page>;
}
