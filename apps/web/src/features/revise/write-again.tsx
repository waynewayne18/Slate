import { useState } from "react";
import type { NoteSection, TopicDetail } from "@snow/shared";
import { tokensFrom } from "../../app/token-words.ts";
import { useAi } from "../../app/use-ai.ts";
import { useSettings } from "../../app/settings.tsx";
import { Button, Dialog, Notice } from "../../ui/index.tsx";
import { ConnectAi } from "../../ui/question/index.tsx";
import { News } from "../rewriting/news.tsx";
import type { useRewrite } from "../rewriting/use-rewrite.ts";

type Rewriting = ReturnType<typeof useRewrite>;
/** An AI needs to be asked for something, also when the student only wants a new version. */
const AFRESH = "Write it afresh and explain it as clearly as you can.";

/** Has the notes written again, all of them or one section. */
export function WriteAgain({ topic, rewriting, label = "Write again" }: { topic: TopicDetail; rewriting: Rewriting; label?: string }) {
  const [open, setOpen] = useState(false);
  return <>
    <Button icon="edit" disabled={Boolean(rewriting.now) || topic.build.state === "running"} onClick={() => setOpen(true)}>{rewriting.now === "notes" ? "Writing your notes" : label}</Button>
    {open && <Dialog title="Write the notes again" onClose={() => setOpen(false)}>{(close) => <Ask topic={topic} close={close} onAsk={(request, categoryId) => void rewriting.run({ rewrite: ["notes"], request, line: "", ...(categoryId ? { categoryId } : {}) })} />}</Dialog>}
  </>;
}

function Ask({ topic: { outline: { categories } }, close, onAsk }: { topic: TopicDetail; close: () => void; onAsk: (request: string, categoryId: string) => void }) {
  const { ai, missing } = useAi(), [categoryId, setCategory] = useState(""), [wish, setWish] = useState("");
  return <form className="stack" onSubmit={(e) => { e.preventDefault(); onAsk(wish.trim() || AFRESH, categoryId); close(); }}>
    {categories.length > 1 && <label className="labelled">What to write again<select className="field" value={categoryId} onChange={(e) => setCategory(e.target.value)}><option value="">All sections</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
    <label className="labelled">What should be different?<input className="field" dir="auto" autoComplete="off" maxLength={500} placeholder="Optional, such as: more worked examples" value={wish} onChange={(e) => setWish(e.target.value)} /></label>
    {missing ? <ConnectAi>Your AI writes the notes and none is connected yet.</ConnectAi> : <Notice><strong>This uses more tokens.</strong> Your AI reads your material again and those tokens {tokensFrom(ai)}.{categories.length > 1 && " One section uses fewer than all of them."} The old notes stay until the new ones are ready.</Notice>}
    <div className="row"><Button type="submit" look="primary" disabled={missing}>Write again</Button><Button onClick={close}>Cancel</Button></div>
  </form>;
}

/** How a rewrite is getting on, and before that an offer for notes from before Snow Study began each concept with its main idea. */
export function NotesNews({ topic, notes, rewriting }: { topic: TopicDetail; notes: readonly NoteSection[]; rewriting: Rewriting }) {
  const { settings: { dismissed }, change } = useSettings(), message = `notes/${topic.id}`;
  const old = notes.length > 0 && !notes.some(({ blocks }) => blocks.some((block) => block.kind === "heading"));
  if (rewriting.now || rewriting.ended) return <News {...rewriting} />;
  if (!old || dismissed.includes(message)) return null;
  return <Notice><div className="row"><span className="grow">Snow Study now writes clearer notes with the main idea first, worked examples and tables. These are still the old kind.</span><WriteAgain topic={topic} rewriting={rewriting} label="Write them again" /><Button look="quiet" onClick={() => change({ dismissed: [...dismissed, message] })}>Not now</Button></div></Notice>;
}
