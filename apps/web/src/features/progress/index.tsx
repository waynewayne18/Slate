import { useApi } from "../../app/api-context.tsx";
import { useClock } from "../../app/clock/provider.tsx";
import { Link } from "../../app/router.tsx";
import { useLoad } from "../../app/use-load.ts";
import { StudyTimes } from "../../ui/study-time/index.tsx";
import { Await, Icon, Page } from "../../ui/index.tsx";
import { percent } from "../../ui/question/marks.ts";
import { NotReady } from "../not-ready.tsx";
import type { TabProps } from "../tabs.ts";
import { Concepts } from "./concepts.tsx";
import { Covered } from "./covered.tsx";
import { tally, toWorkOn } from "./standing.ts";
import { ToWorkOn } from "./to-work-on.tsx";
import "./progress.css";

/** What has been covered, how it went, and what to do next. */
export function ProgressTab({ topic, reload }: TabProps) {
  const api = useApi(), { saves } = useClock();
  const load = useLoad(async () => {
    const [progress, attempts, times] = await Promise.all([api.progress(topic.id), api.attempts(topic.id), api.studyTimes(topic.id)]);
    return { progress, attempts, times };
  }, topic.id, `${topic.build.done}/${saves}`);
  return <Page title="Progress"><Await load={load}>{({ progress, attempts, times }) => {
    if (!progress.coverage.total) return <NotReady topic={topic} reload={reload} what="questions" />;
    const weakest = toWorkOn(progress);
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
      <section>
        <h2>Time studied</h2>
        {times.length > 0 && <StudyTimes times={times} />}
        <p>{times.length ? "" : "Nothing timed yet. "}<Link to={{ screen: "topic", topic: topic.id, tab: "timer" }}>{times.length ? "See every session in Timer" : "Start a timer or the stopwatch"}</Link></p>
      </section>
      <details className="progress-every">
        <summary><Icon name="right" /><h2>Every concept</h2><span className="soft">{progress.coverage.total}</span></summary>
        {progress.categories.map((category) => <div key={category.id} className="progress-category"><h3>{category.name}</h3><Concepts concepts={category.concepts} /></div>)}
      </details>
    </div>;
  }}</Await></Page>;
}
