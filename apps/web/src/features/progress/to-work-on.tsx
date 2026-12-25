import { Link } from "../../app/router.tsx";
import { Concepts } from "./concepts.tsx";
import type { ConceptProgress } from "./standing.ts";

const MOST = 5;

/** The weakest concepts with the way to practise them. Quickfire only asks about what smart questions have covered, so the rest go there first. The page already has a pink button to smart questions, at the top. */
export function ToWorkOn({ topic, weakest }: { topic: string; weakest: ConceptProgress[] }) {
  const shown = weakest.slice(0, MOST), covered = shown.some((c) => c.reviewed), uncovered = shown.some((c) => !c.reviewed);
  const go = (tab: string) => ({ screen: "topic" as const, topic, tab });
  return <section>
    <h2>Work on these first</h2>
    <Concepts concepts={shown} />
    <div className="row">
      {covered && <Link className="btn primary" to={go("quickfire")}>Practise in quickfire</Link>}
      {uncovered && <Link className="btn" to={go("smart")}>{covered ? "Cover the rest in smart questions" : "Cover them in smart questions"}</Link>}
      {covered && !uncovered && <span className="soft">Weak concepts come up more often there.</span>}
    </div>
  </section>;
}
