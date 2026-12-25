import { useApi } from "../../app/api-context.tsx";
import { Link } from "../../app/router.tsx";
import { useLoad } from "../../app/use-load.ts";
import { Await, Page } from "../../ui/index.tsx";
import { percent } from "../../ui/question/marks.ts";
import { NotReady } from "../not-ready.tsx";
import type { TabProps } from "../tabs.ts";
import { Concepts } from "./concepts.tsx";
import { Covered } from "./covered.tsx";
import { tally, toWorkOn } from "./standing.ts";
import { pastTests, Tests } from "./tests.tsx";
import { ToWorkOn } from "./to-work-on.tsx";
import "./progress.css";

/** What has been covered, how it went, and what to do next. */
export function ProgressTab({ topic, reload }: TabProps) {
  const api = useApi();
  const load = useLoad(async () => {
    const [progress, attempts, sessions] = await Promise.all([api.progress(topic.id), api.attempts(topic.id), api.sessions(topic.id)]);
    return { progress, attempts, sessions };
  }, topic.id, topic.build.done);
  return <Page title="Progress"><Await load={load}>{({ progress, attempts, sessions }) => {
    if (!progress.coverage.total) return <NotReady topic={topic} reload={reload} what="questions" />;
    const weakest = toWorkOn(progress), tests = pastTests(sessions);
    return <div className="progress">
      <Covered topic={topic.id} coverage={progress.coverage} />
      {weakest.length > 0 && <ToWorkOn topic={topic.id} weakest={weakest} />}
      {attempts.length > 0 && <section>
        <h2>Your marks</h2>
        <table className="progress-table progress-marks">
          <thead><tr><td /><th scope="col">Answered</th><th scope="col">Full marks</th><th scope="col">Marks earned</th></tr></thead>
          <tbody>{tally(attempts).map((row) => <tr key={row.label}><th scope="row">{row.label}</th><td>{row.answered}</td><td>{row.full}</td><td>{row.answered ? <>{row.awarded} of {row.max} <span className="soft">{percent(row)}%</span></> : "None yet"}</td></tr>)}</tbody>
        </table>
      </section>}
      {tests.length > 0 && <section><h2>Past tests</h2><Tests tests={tests} attempts={attempts} /><p><Link to={{ screen: "topic", topic: topic.id, tab: "test" }}>Look through a past paper</Link></p></section>}
      <section>
        <h2>Every concept</h2>
        {progress.categories.map((category) => <div key={category.id} className="progress-category"><h3>{category.name}</h3><Concepts concepts={category.concepts} /></div>)}
      </section>
    </div>;
  }}</Await></Page>;
}
