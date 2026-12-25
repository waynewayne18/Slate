import { useEffect } from "react";
import type { OpenQuestion } from "@slate/shared";
import { useApi } from "../../app/api-context.tsx";
import { useLoad } from "../../app/use-load.ts";
import { Await, Button, Page } from "../../ui/index.tsx";
import { MarkingSession, Outcome, ResultList } from "../../ui/question/index.tsx";
import { NotReady } from "../not-ready.tsx";
import type { TabProps } from "../tabs.ts";
import { Paper } from "./paper.tsx";
import { Start } from "./start.tsx";
import { useSitting, type Sitting } from "./use-sitting.ts";
import "./test.css";

/** A paper on the whole topic, with no marks or hints until it is handed in. An unfinished one opens where it was left. */
export function TestTab({ topic, reload }: TabProps) {
  const api = useApi(), test = useSitting(topic.id), { sitting } = test;
  // A paper can use questions that were written since this list was loaded, so a new one asks again.
  const load = useLoad(() => Promise.all([api.questions(topic.id), sitting ? null : api.currentSession(topic.id, "test")]), topic.id, `${topic.build.done}/${sitting?.session.id}`);
  const unfinished = sitting ? null : load.data?.[1];
  useEffect(() => { if (unfinished) test.open(unfinished); }, [unfinished]);
  if (!load.data) return <Page title="Test"><Await load={load}>{() => null}</Await></Page>;
  const [questions] = load.data;
  if (sitting?.marked) return <Marked topic={topic} questions={questions} sitting={sitting} marked={sitting.marked} onClose={test.close} />;
  if (sitting?.handedIn) return <MarkingSession topic={topic} session={sitting.session} problem={sitting.problem} onAgain={() => test.handIn(sitting.session)} />;
  if (sitting) return <Paper questions={questions} sitting={sitting} test={test} />;
  if (!questions.length) return <Page title="Test"><NotReady topic={topic} reload={reload} what="questions" /></Page>;
  return unfinished ? null : <Start topic={topic} questions={questions} test={test} />;
}

function Marked({ topic, questions, sitting, marked, onClose }: Pick<TabProps, "topic"> & { questions: readonly OpenQuestion[]; sitting: Sitting; marked: NonNullable<Sitting["marked"]>; onClose: () => void }) {
  const all = { outline: topic.outline, questions, attempts: marked };
  return <Page title="Test marked" focus actions={<Button onClick={onClose}>Back to all tests</Button>}>
    <Outcome {...all} asPercentage />
    <section className="stack"><h2>Your paper</h2><ResultList {...all} numbered /></section>
  </Page>;
}
