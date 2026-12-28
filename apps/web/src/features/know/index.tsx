import { useApi } from "../../app/api-context.tsx";
import { formatCount } from "../../app/format.ts";
import { tokensFrom } from "../../app/token-words.ts";
import { useAi } from "../../app/use-ai.ts";
import { useLoad } from "../../app/use-load.ts";
import type { Recall, TopicDetail } from "@snow/shared";
import { Await, Button, Page } from "../../ui/index.tsx";
import { MissingAi, ProblemNotice, when } from "../../ui/question/index.tsx";
import { NotReady } from "../not-ready.tsx";
import type { TabProps } from "../tabs.ts";
import { Gaps } from "./gaps.tsx";
import { useRecall } from "./use-recall.ts";
import "./know.css";

/** The student writes down all they remember, and sees which parts of the topic are missing from it. */
export function WhatYouKnow({ topic, reload }: TabProps) {
  const api = useApi(), recall = useRecall(topic.id), load = useLoad(() => api.recalls(topic.id), topic.id, recall.shown);
  if (!topic.outline.categories.length) return <Page title="What you know"><NotReady topic={topic} reload={reload} what="questions" /></Page>;
  return <Page title="What you know"><Await load={load}>{(recalls) => {
    const shown = recalls.find((r) => r.id === recall.shown);
    if (shown) return <Gaps key={shown.id} topic={topic} recall={shown} onChanged={load.reload} onAgain={() => recall.show()} />;
    return <><Write topic={topic} recall={recall} /><Past topic={topic} recalls={recalls} onOpen={recall.show} /></>;
  }}</Await></Page>;
}

function Write({ topic: { outline: { categories } }, recall: { draft, setDraft, check, checking = false, problem } }: { topic: TopicDetail; recall: ReturnType<typeof useRecall> }) {
  const { ai, missing } = useAi();
  return <form className="know-write" onSubmit={(e) => { e.preventDefault(); void check(); }}>
    <p>Write down everything you remember without looking it up. Your AI finds the gaps and your next smart questions begin there. Nothing here gets a mark.</p>
    {categories.length > 1 && <label className="labelled">What are you writing about?<select className="field" disabled={checking} value={draft.categoryId ?? ""} onChange={(e) => setDraft({ text: draft.text, ...(e.target.value ? { categoryId: e.target.value } : {}) })}><option value="">The whole topic</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
    <label className="labelled">What do you know about it?<textarea className="field" dir="auto" maxLength={50_000} readOnly={checking} placeholder="Terms, reasons, steps, examples. Rough notes are fine and so is the wrong order." value={draft.text} onChange={(e) => setDraft({ ...draft, text: e.target.value })} /></label>
    <MissingAi />
    {problem && <ProblemNotice problem={problem} />}
    <div className="row"><Button type="submit" look="primary" disabled={missing || checking || !draft.text.trim()}>{checking ? "Looking for the gaps" : "Find my gaps"}</Button>
      <span className="soft small">{checking ? "This takes about a minute. You can look at another tab meanwhile." : <>One part at a time works best. Each check uses tokens that {tokensFrom(ai)}.</>}</span></div>
  </form>;
}

function Past({ topic, recalls, onOpen }: { topic: TopicDetail; recalls: readonly Recall[]; onOpen: (id: string) => void }) {
  return recalls.length > 0 && <section className="stack"><h2>What you wrote before</h2><ul className="know-past">{recalls.toReversed().map(({ id, at, categoryId, concepts }) => {
    const gaps = concepts.filter((c) => c.state !== "solid").length;
    return <li key={id}><button type="button" onClick={() => onOpen(id)}><strong>{topic.outline.categories.find((c) => c.id === categoryId)?.name ?? "The whole topic"}</strong><span className="soft">{when(at)}</span><span>{gaps ? formatCount(gaps, "gap") : "No gaps"}</span></button></li>;
  })}</ul></section>;
}
