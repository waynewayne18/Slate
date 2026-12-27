import { inUse, type Attempt, type OpenQuestion } from "@snow/shared";
import { useApi } from "../../app/api-context.tsx";
import { Link } from "../../app/router.tsx";
import { useSettings } from "../../app/settings.tsx";
import { useAction, useLoad } from "../../app/use-load.ts";
import { Button, Creature, Page } from "../../ui/index.tsx";
import { MoreNews } from "../more/index.tsx";
import type { TabProps } from "../tabs.ts";
import { Outcome, ProblemNotice, ResultList, total } from "../../ui/question/index.tsx";
import { asked } from "./amount.tsx";
import { RunningOut } from "./running-out.tsx";

/** The whole session, marked. */
export function End({ topic, reload, questions, attempts, onAgain }: TabProps & { questions: readonly OpenQuestion[]; attempts: readonly Attempt[]; onAgain: () => Promise<void> }) {
  const api = useApi(), { settings } = useSettings(), ever = useLoad(() => api.attempts(topic.id), topic.id);
  const again = useAction(onAgain), all = total(attempts), perfect = all.awarded === all.max;
  const lost = attempts.filter((a) => a.awarded < a.max), full = attempts.filter((a) => a.awarded === a.max);
  const marked = { outline: topic.outline, questions };
  return <Page title="Session finished" focus actions={<Creature name={topic.name} size={64} fill={all.max ? all.awarded / all.max : 0} motion={perfect ? "hop" : undefined} />}>
    <Outcome {...marked} attempts={attempts} />
    <MoreNews topic={topic} reload={reload} />
    {ever.data && <RunningOut topic={topic} reload={reload} questions={questions} attempts={ever.data} count={asked(settings.smartQuestions, inUse(questions).length)} />}
    {again.problem && <ProblemNotice problem={again.problem} />}
    <div className="row"><Link className="btn primary" to={{ screen: "topic", topic: topic.id, tab: "quickfire" }}>Go over it in quickfire</Link><Button disabled={again.busy} onClick={again.run}>Start another session</Button></div>
    {lost.length > 0 && <section className="stack"><h2>Where you lost marks</h2><ResultList {...marked} attempts={lost} /></section>}
    {full.length > 0 && <section className="stack"><h2>Full marks</h2><ResultList {...marked} attempts={full} /></section>}
  </Page>;
}
