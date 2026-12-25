import { useState } from "react";
import { TEST_MARKS } from "@slate/engine";
import type { OpenQuestion, TopicDetail } from "@slate/shared";
import { useApi } from "../../app/api-context.tsx";
import { formatCount } from "../../app/format.ts";
import { useAction, useLoad } from "../../app/use-load.ts";
import { Await, Button, Choice, Notice, Page, Panel } from "../../ui/index.tsx";
import { attemptsOf, MissingAi, PastSessions, ProblemNotice } from "../../ui/question/index.tsx";
import type { useSitting } from "./use-sitting.ts";

const TIMES = [{ value: 0, label: "No timer" }, ...[30, 60, 90, 120].map((value) => ({ value, label: `${value} minutes` }))];

/** The front of the paper, and the papers handed in before. */
export function Start({ topic, questions, test }: { topic: TopicDetail; questions: readonly OpenQuestion[]; test: ReturnType<typeof useSitting> }) {
  const [minutes, setMinutes] = useState(0);
  const start = useAction(() => test.begin(minutes || undefined));
  const asked = new Set(questions.map((q) => q.conceptId));
  const parts = topic.outline.categories.map((c) => ({ ...c, count: c.concepts.filter((x) => asked.has(x.id)).length })).filter((c) => c.count);
  const available = questions.reduce((n, q) => n + q.marks, 0);
  return <Page title="Test" focus>
    <MissingAi />
    {topic.build.state === "running" && <Notice>More questions are still being written. A test you start now only covers what is ready.</Notice>}
    <Panel title={topic.name} className="test-cover">
      <p>Answer every question, in any order. There are no marks or hints until you hand it in.</p>
      <dl><dt>Covers</dt><dd><ul>{parts.map((c) => <li key={c.id}><bdi>{c.name}</bdi> <span className="soft">{formatCount(c.count, "concept")}</span></li>)}</ul></dd>
        <dt>Marks</dt><dd>{available < TEST_MARKS ? `Up to ${available}.` : `About ${TEST_MARKS}. Fewer if the topic is small, more if it is large.`} Short questions come first.</dd></dl>
      <Choice legend="Time allowed" options={TIMES} value={minutes} onChange={setMinutes} />
      {minutes > 0 && <p className="soft">The clock keeps running if you close Slate. The test hands itself in when the time is up.</p>}
      <div><Button look="primary" disabled={start.busy} onClick={start.run}>Start the test</Button></div>
    </Panel>
    {start.problem && <ProblemNotice problem={start.problem} />}
    <Past topic={topic.id} onOpen={test.showMarks} />
  </Page>;
}

function Past({ topic, onOpen }: { topic: string; onOpen: ReturnType<typeof useSitting>["showMarks"] }) {
  const api = useApi();
  const load = useLoad(() => Promise.all([api.sessions(topic), api.attempts(topic)]), topic);
  return <Await load={load}>{([sessions, attempts]) => {
    const tests = sessions.filter((s) => s.mode === "test" && s.finishedAt);
    return tests.length > 0 && <section className="stack"><h2>Past tests</h2><PastSessions sessions={tests} attempts={attempts} onOpen={(session) => onOpen(session, attemptsOf(session, attempts))} /></section>;
  }}</Await>;
}
