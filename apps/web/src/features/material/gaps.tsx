import { useApi } from "../../app/api-context.tsx";
import { formatCount } from "../../app/format.ts";
import { problemOf, type Problem } from "../../app/problem.ts";
import { useKept } from "../../app/use-kept.ts";
import { Button } from "../../ui/index.tsx";
import { ProblemNotice } from "../../ui/question/problem.tsx";
import type { TabProps } from "../tabs.ts";

/** Longer lists would push the rest of the page away. */
const SHOWN = 8;
interface Writing { busy: boolean; /** How many questions the last go added. */ added?: number; problem?: Problem }
const START: Writing = { busy: false };

/** Ideas that Snow Study can't ask about in a second way yet, and the button that has more questions written for them. */
export function Gaps({ topic: { id, gaps, build }, reload }: TabProps) {
  const api = useApi();
  // An AI takes a minute or more, so this goes on while the student looks at another tab.
  const [{ busy, added, problem }, set] = useKept(`gaps/${id}`, START);
  const write = async () => {
    if (busy) return;
    set({ busy: true });
    let written = 0;
    try {
      // One after another, because a topic takes one job at a time.
      for (const category of new Set(gaps.map((g) => g.categoryId))) written += await api.writeMore(id, { what: "questions", categoryId: category });
      set({ busy: false, added: written });
    } catch (error) { set({ busy: false, problem: problemOf(error), ...(written ? { added: written } : {}) }); }
    reload();
  };
  // Until everything has been prepared once, what is missing is simply still to come.
  if (build.state !== "done" || (!gaps.length && added === undefined)) return null;
  const more = gaps.length - SHOWN;
  return <section className="stack">
    <h2>Ideas that need more questions</h2>
    {gaps.length > 0 && <>
      <p>Snow Study wants at least two different questions on each idea, so that remembering an answer isn't enough. {gaps.length === 1 ? "This one doesn't have them yet:" : `These ${gaps.length} don't have them yet:`}</p>
      <ul className="material-gaps">{gaps.slice(0, SHOWN).map(({ idea }, i) => <li key={i}><bdi>{idea}</bdi></li>)}{more > 0 && <li className="soft">and {more} more</li>}</ul>
    </>}
    {added !== undefined && !busy && <p role="status">{added ? `${formatCount(added, "question")} added.${gaps.length ? "" : " Every idea now has at least two."}` : "No new questions came back. Adding more material on these ideas can help."}</p>}
    {problem && <ProblemNotice problem={problem} />}
    {gaps.length > 0 && <div><Button aria-disabled={busy} onClick={write}>{busy ? "Writing more questions" : "Write more questions"}</Button></div>}
  </section>;
}
