import { reviewedConcepts } from "@slate/engine";
import { inUse, type OpenQuestion } from "@slate/shared";
import { useApi } from "../../app/api-context.tsx";
import { useLoad } from "../../app/use-load.ts";
import { useRewrites } from "../../app/use-rewrites.ts";
import { Button } from "../../ui/index.tsx";
import { outOf } from "../../ui/question/index.tsx";
import { SideList, type SideListState } from "../../ui/side-list/index.tsx";
import { MoreButton } from "../more/index.tsx";
import type { TabProps } from "../tabs.ts";
import type { useRound } from "./use-round.ts";

/** Every question that quickfire can ask now, by category, with the marks each got last time. */
export function QuestionList({ topic, reload, list, round }: TabProps & { list: SideListState; round: ReturnType<typeof useRound> }) {
  const api = useApi(), { question, busy, from, run } = round;
  const load = useLoad(() => Promise.all([api.questions(topic.id), api.attempts(topic.id), api.sessions(topic.id)]), topic.id, `${topic.made.questions}/${useRewrites(topic.id)[0]}/${run.length}`);
  const [questions, attempts, sessions] = load.data ?? [[], [], []];
  const covered = reviewedConcepts(sessions, questions), last = new Map(attempts.toSorted((a, b) => a.at.localeCompare(b.at)).map((a) => [a.questionId, a]));
  const numbered = topic.outline.categories.flatMap((c) => inUse(questions).filter((q) => q.categoryId === c.id && (from === "all" || covered.has(q.conceptId)))).map((q, i) => ({ q, number: i + 1 }));
  const item = ({ q, number }: { q: OpenQuestion; number: number }) => {
    const mark = last.get(q.id);
    return { id: q.id, label: number, name: `Question ${number}, ${mark ? `${outOf(mark)} last time` : "not answered yet"}`, ...(mark ? { done: mark.awarded / mark.max } : {}) };
  };
  const groups = topic.outline.categories.map(({ id, name }) => ({ id, name, items: numbered.filter(({ q }) => q.categoryId === id).map(item) })).filter((group) => group.items.length);
  return <SideList list={list} title="Questions" current={question?.id} busy={busy} groups={groups} onGo={(id) => void round.goTo(questions.find((q) => q.id === id)!)}>
    <Button icon="shuffle" disabled={busy} onClick={() => { list.bar.change(false); void round.refresh(); }}>Refresh questions</Button>
    <MoreButton topic={topic} reload={reload} what="questions" />
  </SideList>;
}
