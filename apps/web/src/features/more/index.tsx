import { useState } from "react";
import type { More } from "@slate/shared";
import { formatCount } from "../../app/format.ts";
import { tokensFrom } from "../../app/token-words.ts";
import { useAi } from "../../app/use-ai.ts";
import { Button, Choice, Dialog, Notice } from "../../ui/index.tsx";
import { ConnectAi, ProblemNotice } from "../../ui/question/index.tsx";
import type { TabProps } from "../tabs.ts";
import { useMore } from "./use-more.ts";

type What = More["what"];
const NAMES = { cards: "flashcard", questions: "question" } satisfies Record<What, string>;
const KINDS = [{ value: "cards", label: "Flashcards" }, { value: "questions", label: "Questions" }] as const;
const WHERE = { cards: "They're in the Flashcards tab.", questions: "They'll come up in your next session, or as soon as you press Refresh questions." } satisfies Record<What, string>;

/** Opens the form that asks for new flashcards or questions. It isn't there until the topic has been prepared once. */
export function MoreButton({ topic, reload, what, category = "", label = `Add ${NAMES[what]}s` }: TabProps & { /** What the form starts on. */ what: What; category?: string; label?: string }) {
  const { writing, write } = useMore(topic, reload), [open, setOpen] = useState(false);
  if (!topic.outline.categories.length || topic.build.state === "running") return null;
  return <>
    <Button icon="plus" disabled={Boolean(writing)} onClick={() => setOpen(true)}>{writing ? `Writing new ${NAMES[writing]}s` : label}</Button>
    {open && <Ask topic={topic} what={what} category={category} onAsk={(more) => void write(more)} onClose={() => setOpen(false)} />}
  </>;
}

function Ask({ topic: { outline: { categories } }, what: first, category, onAsk, onClose }: Pick<TabProps, "topic"> & { what: What; category: string; onAsk: (more: More) => void; onClose: () => void }) {
  const [what, setWhat] = useState(first), [categoryId, setCategory] = useState(category), [wish, setWish] = useState("");
  const { ai, missing } = useAi(), request = wish.trim();
  return <Dialog title="Add more" onClose={onClose}>{(close) => <form className="stack" onSubmit={(e) => { e.preventDefault(); onAsk({ what, ...(categoryId ? { categoryId } : {}), ...(request ? { request } : {}) }); close(); }}>
    <Choice legend="What to add" options={KINDS} value={what} onChange={setWhat} />
    {categories.length > 1 && <label className="labelled">What about<select className="field" value={categoryId} onChange={(e) => setCategory(e.target.value)}><option value="">The whole topic</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
    <label className="labelled">Anything in particular?<input className="field" dir="auto" autoComplete="off" maxLength={500} placeholder="Optional, such as: harder ones, with code" value={wish} onChange={(e) => setWish(e.target.value)} /></label>
    {missing ? <ConnectAi>Your AI writes these, and none is connected yet.</ConnectAi> : <><Notice><strong>This uses more tokens.</strong> Your AI reads your material again and writes something new, and those tokens {tokensFrom(ai)}.{categories.length > 1 && " One category uses fewer than the whole topic."}</Notice><p className="soft small">{what === "cards" ? "This takes about a minute." : `This can take a few minutes${categoryId || categories.length === 1 ? "" : ", and longer for a large topic"}.`} You can keep studying meanwhile.</p></>}
    <div className="row"><Button type="submit" look="primary" disabled={missing}>Add them</Button><Button onClick={close}>Cancel</Button></div>
  </form>}</Dialog>;
}

/** How the last go ended, until the student closes it. */
export function MoreNews({ topic, reload, here }: TabProps & { /** What this tab shows, so there is no need to say where it is. */ here?: What }) {
  const { ended, forget } = useMore(topic, reload);
  if (!ended) return null;
  const { what, added, problem } = ended, close = <Button look="quiet" icon="close" aria-label="Close this message" onClick={forget} />;
  const saved = `${formatCount(added, `new ${NAMES[what]}`)} added.`;
  if (problem) return <ProblemNotice problem={added ? { ...problem, message: `${saved} Then it stopped: ${problem.message}` } : problem}>{close}</ProblemNotice>;
  return <Notice><div className="row"><span className="grow">{added ? what === here ? saved : `${saved} ${WHERE[what]}` : "Your AI found nothing new to add. Ask for something in particular, or add more material."}</span>{close}</div></Notice>;
}
