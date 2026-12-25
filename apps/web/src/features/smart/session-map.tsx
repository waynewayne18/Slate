import type { Session } from "@slate/shared";
import { roundName, stepName, toMap } from "./plan.ts";

/** How big a block can be for this many steps to stay readable. */
const size = (steps: number) => (steps <= 48 ? "large" : steps <= 90 ? "" : "small");

/** The whole session at a glance: cards are low blocks and questions tall ones. */
export function SessionMap({ session, done, now }: { session: Session; done: number; now: number }) {
  return <div className={`smart-map ${size(session.steps.length)}`} role="img" aria-label={`${roundName(session, now)}, ${stepName(session, now)}`}>
    {toMap(session, done, now).map((cycle) => <div key={cycle.name} className="smart-cycle"><span className="pixel">{cycle.name}</span>{cycle.steps.map((step, i) => <i key={i} className={`${step.kind} ${step.state}`} />)}</div>)}
  </div>;
}
