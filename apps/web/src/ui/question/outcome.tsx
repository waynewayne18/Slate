import type { Attempt, OpenQuestion, Outline } from "@slate/shared";
import { Blocks, Icon } from "../index.tsx";
import { byCategory, outOf, percent, total } from "./marks.ts";
import { Result } from "./result.tsx";

interface MarkedProps { outline: Outline; questions: readonly OpenQuestion[]; attempts: readonly Attempt[] }

/** How a finished session went, in all and by category. */
export function Outcome({ outline, questions, attempts, asPercentage }: MarkedProps & { asPercentage?: boolean }) {
  const all = total(attempts), categories = byCategory(outline, questions, attempts);
  return <section className="outcome stack">
    <p className="outcome-total"><strong className="pixel">{asPercentage ? `${percent(all)}%` : outOf(all)}</strong>{asPercentage && <span>{outOf(all)}</span>}</p>
    <Blocks value={all.awarded} max={all.max} count={24} label={outOf(all)} />
    {categories.length > 1 && <><h2>Marks by category</h2>
      <ul className="outcome-categories">{categories.map((c) => <li key={c.id}><span>{c.name}</span><Blocks value={c.awarded} max={c.max} label={`${percent(c)}%`} /><span className="pixel">{outOf(c)}</span></li>)}</ul></>}
  </section>;
}

/** Marked answers under the concept each one tests. Those that lost marks are open. */
export function ResultList({ outline, questions, attempts, numbered }: MarkedProps & { /** Their numbers on a test paper. */ numbered?: boolean }) {
  const concepts = new Map(outline.categories.flatMap((c) => c.concepts).map((c) => [c.id, c.name]));
  return <div className="results">{attempts.map((attempt, i) => {
    const question = questions.find((q) => q.id === attempt.questionId), full = attempt.awarded === attempt.max;
    return question && <details key={attempt.id} open={!full}>
      <summary><Icon name={full ? "tick" : "close"} /><span>{numbered && `${i + 1}. `}<bdi>{concepts.get(attempt.conceptId)}</bdi></span><span className="pixel">{outOf(attempt)}</span></summary>
      <Result question={question} attempt={attempt} inList />
    </details>;
  })}</div>;
}
