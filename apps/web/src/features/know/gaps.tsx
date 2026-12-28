import type { Recall, RecallState, TopicDetail } from "@snow/shared";
import { useApi } from "../../app/api-context.tsx";
import { useRouter } from "../../app/router.tsx";
import { useAction, useLoad } from "../../app/use-load.ts";
import { Blocks, Button, Prose } from "../../ui/index.tsx";
import { ProblemNotice } from "../../ui/question/index.tsx";
import { OpenNotes } from "../notes/pop-up.tsx";
import { usePlay } from "../use-play.ts";

const STATES: { state: RecallState; title: string; label: string }[] = [
  { state: "wrong", title: "Put this right", label: "Mixed up" },
  { state: "missing", title: "Not there yet", label: "Missing" },
  { state: "partly", title: "Partly there", label: "Partly there" },
  { state: "solid", title: "You know this", label: "Know it" },
];

interface GapsProps { topic: TopicDetail; recall: Recall; onChanged: () => void; onAgain: () => void }

/** What came of it, the gaps first. The student can disagree, and that counts. */
export function Gaps({ topic, recall, onChanged, onAgain }: GapsProps) {
  const api = useApi(), router = useRouter(), smart = usePlay(topic.id), open = useLoad(() => api.currentSession(topic.id, "smart"), topic.id);
  const names = new Map(topic.outline.categories.flatMap((c) => c.concepts).map((c) => [c.id, c.name]));
  // Those that are gone from the topic have no name any more.
  const concepts = recall.concepts.filter((c) => names.has(c.conceptId)), solid = concepts.filter((c) => c.state === "solid").length, gaps = concepts.length - solid;
  const correct = useAction(async (concept: string, state: RecallState) => { await api.correctRecall(topic.id, recall.id, concept, state); onChanged(); });
  const practise = useAction(async () => {
    await (open.data ? smart.restart(open.data) : smart.begin());
    router.go({ screen: "topic", topic: topic.id, tab: "smart" });
  });
  const problem = practise.problem ?? correct.problem;
  return <>
    <section className="know-sum"><h2>You know {solid} of {concepts.length} {concepts.length === 1 ? "concept" : "concepts"} well</h2><Blocks value={solid} max={concepts.length} count={Math.min(24, concepts.length)} label={`${solid} of ${concepts.length} concepts known well`} /></section>
    {problem && <ProblemNotice problem={problem} />}
    <div className="row"><Button look="primary" disabled={practise.busy || (!open.data && open.data !== null)} onClick={practise.run}>{practise.busy ? "Writing your flashcards" : gaps ? "Practise your gaps" : "Try harder questions"}</Button><OpenNotes topic={topic} concept={concepts.find((c) => c.state !== "solid")?.conceptId} /><Button onClick={onAgain}>Write something new</Button></div>
    <p className="soft small">{gaps ? "Smart questions starts with these gaps. It asks easier questions where something is missing and harder ones where you're solid." : "Smart questions now asks you the harder questions."}{open.data && " This closes the session you have open. Its marks stay but answers without a mark go."}</p>
    {STATES.map(({ state, title }) => {
      const own = concepts.filter((c) => c.state === state);
      return own.length > 0 && <section key={state} className={`know-group ${state}`}><h3>{title}</h3><ul>{own.map(({ conceptId, note }) => <li key={conceptId}>
        <div><strong>{names.get(conceptId)}</strong>{note && <Prose text={note} />}</div>
        <select className="field" aria-label={`How well you know ${names.get(conceptId)!}`} value={state} disabled={correct.busy} onChange={(e) => void correct.run(conceptId, e.target.value as RecallState)}>{STATES.map((s) => <option key={s.state} value={s.state}>{s.label}</option>)}</select>
      </li>)}</ul></section>;
    })}
    <details className="know-text"><summary>What you wrote</summary><p dir="auto">{recall.text}</p></details>
  </>;
}
