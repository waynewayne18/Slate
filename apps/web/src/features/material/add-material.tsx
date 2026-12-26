import { useEffect, useRef, useState, type ReactNode } from "react";
import { uploadTypes, type Doubt } from "@slate/shared";
import { useApi } from "../../app/api-context.tsx";
import { formatBytes } from "../../app/format.ts";
import { Link } from "../../app/router.tsx";
import { Button, Creature, Icon } from "../../ui/index.tsx";
import { AskPurpose } from "./ask-purpose.tsx";
import { topicName, useDraft, type Draft, type Part } from "./draft.ts";
import { LONGEST_TOPIC } from "./names.ts";
import "./add-material.css";

interface AddMaterialProps {
  draft: Draft;
  title: string;
  /** What the button says. */
  action: string;
  /** Whether a file is being dragged over the page. */
  dragging: boolean;
  /** Asks what to call the topic. */
  named?: boolean;
  /** Gets the topic's id once everything is in. Neither this nor `onStopped` is called if the student has left the screen. */
  onAdded: (topic: string) => void;
  /** Something needs the student first. Some of the material may be in already. */
  onStopped?: () => void;
  /** Something to know before sending. */
  children?: ReactNode;
}

/** One place to drop, paste or type material: for a new topic on Home, and for more of it in the Material tab. */
export function AddMaterial({ draft, title, action, dragging, named, onAdded, onStopped, children }: AddMaterialProps) {
  const api = useApi();
  const state = useDraft(draft), { text, parts, busy, reading, problem } = state, called = topicName(state);
  const [missing, setMissing] = useState<string>();
  const picker = useRef<HTMLInputElement>(null), notes = useRef<HTMLTextAreaElement>(null), name = useRef<HTMLInputElement>(null), list = useRef<HTMLUListElement>(null);
  const here = useRef(true), [asking, setAsking] = useState<{ doubt: Doubt; answer: (purpose: string) => void }>(), skip = useRef<() => void>(undefined);
  // Nobody is left to answer once this screen has gone, so then the material is prepared as it is.
  useEffect(() => { here.current = true; return () => { here.current = false; skip.current?.(); }; }, []);
  const askPurpose = (doubt: Doubt) => new Promise<string>((answer) => {
    if (!here.current) return answer("");
    skip.current = () => answer("");
    setAsking({ doubt, answer });
  });
  // The list can be longer than what shows of it, and what went wrong must not be further down.
  useEffect(() => { if (!busy) list.current?.querySelector(".adder-part-why")?.scrollIntoView({ block: "nearest" }); }, [busy]);

  const ask = (message: string, field: HTMLElement | null) => { setMissing(message); field?.focus(); };
  const send = async () => {
    if (!text.trim() && !parts.length) return ask("Add a file or some notes first.", notes.current);
    if (named && !called.trim()) return ask("Give the topic a name.", name.current);
    setMissing(undefined);
    const topic = await draft.send(api, askPurpose);
    if (!here.current) return;
    if (topic) onAdded(topic); else onStopped?.();
  };

  return <><form className={dragging ? "adder dragging" : "adder"} aria-busy={busy} onSubmit={(e) => { e.preventDefault(); void send(); }}>
    <header className="adder-head"><h2>{title}</h2><Button look="quiet" icon="upload" onClick={() => picker.current!.click()}>Choose files</Button></header>
    <input ref={picker} type="file" multiple hidden accept={uploadTypes.join()} onChange={(e) => { draft.addFiles([...e.target.files!]); e.target.value = ""; }} />
    <textarea ref={notes} className="adder-notes" aria-label="Notes" placeholder="Paste or type your notes, or drop files anywhere on this page" dir="auto" value={text} onChange={(e) => draft.write(e.target.value)} />
    {parts.length > 0 && <ul ref={list} className="adder-parts">{parts.map((part) => <PartRow key={part.id} part={part} onRemove={() => draft.remove(part.id)} />)}</ul>}
    {missing ?? problem ? <p className="adder-word" role="alert">{missing ?? problem!.message}{problem?.kind === "auth" && <Link to={{ screen: "settings" }}>Open Settings</Link>}</p> : children && <p className="adder-word">{children}</p>}
    <footer className="adder-end">
      {named && <label className="adder-name">{called.trim() && <Creature name={called.trim()} size={48} />}<span>Topic name<input ref={name} dir="auto" autoComplete="off" maxLength={LONGEST_TOPIC} value={called} onChange={(e) => draft.rename(e.target.value)} /></span></label>}
      {/* It isn't disabled while busy, because it would lose the focus. A second press does nothing. */}
      <button className="adder-go" aria-disabled={busy}>{reading ? "Reading it" : busy ? "Adding" : action}</button>
    </footer>
    {dragging && <div className="adder-drop">Drop to add</div>}
  </form>
  {asking && <AskPurpose doubt={asking.doubt} onAnswer={(purpose) => { setAsking(undefined); asking.answer(purpose); }} />}</>;
}

function PartRow({ part: { name, content, state, why }, onRemove }: { part: Part; onRemove: () => void }) {
  const waiting = typeof content === "string" ? "" : formatBytes(content.size);
  return <li className="adder-part">
    <span className="adder-part-name" title={name}><bdi>{name}</bdi></span>
    <span className="soft small">{{ waiting, adding: "Adding", added: "Added", failed: "Not added" }[state]}</span>
    {why && <span className="adder-part-why">{why}</span>}
    {state === "added" ? <Icon name="tick" /> : <Button look="quiet" icon="close" aria-label={`Remove ${name}`} disabled={state === "adding"} onClick={onRemove} />}
  </li>;
}
