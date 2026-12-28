import { useState } from "react";
import { CHANGE_MAX, type ChangePlan, type Rewrite, type TopicDetail } from "@snow/shared";
import { useApi } from "../../app/api-context.tsx";
import { formatCount } from "../../app/format.ts";
import { tokensFrom } from "../../app/token-words.ts";
import { useAi } from "../../app/use-ai.ts";
import { useAction } from "../../app/use-load.ts";
import { Button, Dialog, Notice } from "../../ui/index.tsx";
import { ConnectAi, ProblemNotice } from "../../ui/question/index.tsx";
import { NotAllowed } from "../rewriting/not-allowed.tsx";
import { Guidelines } from "./guidelines.tsx";
import type { Agreed } from "../rewriting/use-rewrite.ts";

const EXAMPLES = ["Make every question more detailed, then write them again", "Make the questions shorter and simpler, then write them again", "Rewrite the flashcards so each one holds a single short fact", "Perry should explain with an everyday example first"];
const NAMES = { questions: "question", cards: "flashcard", notes: "section" } satisfies Record<Rewrite["what"], string>;

interface CustomiseProps { topic: TopicDetail; onAgree: (agreed: Agreed) => void; onClose: () => void }

/** Asks the AI for a change in the student's own words, shows what that would do, and only then does it. */
export function Customise({ topic, onAgree, onClose }: CustomiseProps) {
  return <Dialog wide title="Customise your agent directly" onClose={onClose}>{(close) => <Form topic={topic} onAgree={(agreed) => { onAgree(agreed); close(); }} close={close} />}</Dialog>;
}

function Form({ topic, onAgree, close }: Omit<CustomiseProps, "onClose"> & { close: () => void }) {
  const api = useApi(), { ai, missing } = useAi(), { categories } = topic.outline;
  const [wish, setWish] = useState(""), [categoryId, setCategory] = useState(""), [plan, setPlan] = useState<ChangePlan>();
  const ask = useAction(async () => { setPlan(undefined); setPlan(await api.planChange(topic.id, wish.trim())); });
  const change = (text: string) => { setWish(text); setPlan(undefined); ask.clear(); };
  return <>
    <Notice><strong>This can use a lot of tokens.</strong> Writing things again takes about as much as preparing them did and those tokens {tokensFrom(ai)}.{categories.length > 1 && " One category uses fewer than the whole topic."}</Notice>
    {missing && <ConnectAi>Your AI makes the changes and none is connected yet.</ConnectAi>}
    <form className="stack" onSubmit={(e) => { e.preventDefault(); void ask.run(); }}>
      <label className="labelled">What should your agent do differently?<textarea className="field" dir="auto" rows={3} maxLength={CHANGE_MAX} placeholder={`Such as: ${EXAMPLES[0]!.toLowerCase()}`} value={wish} disabled={ask.busy} onChange={(e) => change(e.target.value)} /></label>
      {!plan && <ul className="customise-examples" aria-label="Examples">{EXAMPLES.map((text) => <li key={text}><button type="button" disabled={ask.busy} onClick={() => change(text)}>{text}</button></li>)}</ul>}
      {categories.length > 1 && <label className="labelled">What to write again<select className="field" value={categoryId} onChange={(e) => setCategory(e.target.value)}><option value="">The whole topic</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
      {!plan && <div className="row"><Button type="submit" look="primary" disabled={missing || ask.busy || !wish.trim()}>{ask.busy ? "Working out what to change" : "Ask your agent"}</Button><Button onClick={close}>Cancel</Button></div>}
    </form>
    {ask.problem && <ProblemNotice problem={ask.problem} />}
    {plan && (plan.refused.length ? <NotAllowed refused={plan.refused} perry={plan.perry}>This goes against the guidelines so nothing has changed. Say it differently and ask again.</NotAllowed>
      : <Plan key={plan.summary} topic={topic} plan={plan} request={wish.trim()} categoryId={categoryId} onAgree={onAgree} close={close} />)}
    <Guidelines />
  </>;
}

/** What is going to happen, for the student to agree to. */
function Plan({ topic, plan, request, categoryId, onAgree, close }: Omit<CustomiseProps, "onClose"> & { plan: ChangePlan; request: string; categoryId: string; close: () => void }) {
  const ready = topic.outline.categories.length > 0, rewrite = ready ? plan.rewrite : [], where = topic.outline.categories.find((c) => c.id === categoryId)?.name;
  const [again, setAgain] = useState<readonly Rewrite["what"][]>(rewrite), [keep, setKeep] = useState(Boolean(plan.line));
  const nothing = !again.length && !keep;
  const list = (what: Rewrite["what"]) => `Write the ${what === "cards" ? "flashcards" : what === "notes" ? "revision notes" : "questions"} again ${where ? `for ${where}` : `for the whole topic (${formatCount(topic.made[what], NAMES[what])} now)`}`;
  return <section className="customise-plan" aria-live="polite">
    <h3>What will change</h3>
    <p dir="auto">{plan.summary || "Your agent didn't find anything to change. Say it differently and ask again."}</p>
    {rewrite.map((what) => <label key={what} className="tick-line"><input type="checkbox" checked={again.includes(what)} onChange={(e) => setAgain(e.target.checked ? [...again, what] : again.filter((other) => other !== what))} />{list(what)}</label>)}
    {plan.line && <label className="tick-line"><input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} /><span>Add this to snow.md so new things follow it in every topic: <q dir="auto">{plan.line}</q></span></label>}
    {again.length > 0 && <p className="soft small">This can take several minutes and you can keep studying. The old ones stay until the new ones are ready and your marks and progress stay too.</p>}
    <div className="row"><Button look="primary" disabled={nothing} onClick={() => onAgree({ rewrite: again, request, line: keep ? plan.line : "", ...(categoryId ? { categoryId } : {}) })}>{again.length ? "Write them again" : "Change it"}</Button><Button onClick={close}>Leave it as it is</Button></div>
  </section>;
}
