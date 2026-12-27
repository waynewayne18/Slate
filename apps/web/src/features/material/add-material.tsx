import { useEffect, useRef, useState, type ReactNode } from "react";
import { uploadTypes, type Doubt } from "@slate/shared";
import { useApi } from "../../app/api-context.tsx";
import { formatBytes } from "../../app/format.ts";
import { Link } from "../../app/router.tsx";
import { useSettings } from "../../app/settings.tsx";
import { useAi } from "../../app/use-ai.ts";
import { Button, Creature, Icon } from "../../ui/index.tsx";
import { AskPurpose } from "./ask-purpose.tsx";
import { TokenWarning } from "./token-warning.tsx";
import { topicName, useDraft, type Draft, type Part } from "./draft.ts";
import { LONGEST_PURPOSE, LONGEST_TOPIC } from "./names.ts";
import "./add-material.css";

interface AddMaterialProps {
  draft: Draft;
  title: string;
  /** What the button says. */
  action: string;
  /** Whether a file is being dragged over the page. */
  dragging: boolean;
  /** Asks what to call the topic, and what it is for. */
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
  const api = useApi(), { settings: { tokenWarning } } = useSettings(), { missing: noAi } = useAi();
  const state = useDraft(draft), { text, purpose, parts, busy, reading, problem } = state, called = topicName(state);
  const [missing, setMissing] = useState<string>();
  const picker = useRef<HTMLInputElement>(null), notes = useRef<HTMLTextAreaElement>(null), name = useRef<HTMLInputElement>(null), list = useRef<HTMLUListElement>(null);
  const here = useRef(true), [asking, setAsking] = useState<ReactNode>(), skip = useRef<() => void>(undefined);
  // Nobody is left to answer once this screen has gone.
  useEffect(() => { here.current = true; return () => { here.current = false; skip.current?.(); }; }, []);
  /** Opens a question over the page. `otherwise` is the answer of someone who has left it. */
  const ask = <T,>(otherwise: T, dialog: (onAnswer: (value: T) => void) => ReactNode) => new Promise<T>((answer) => {
    if (!here.current) return answer(otherwise);
    skip.current = () => answer(otherwise);
    setAsking(dialog((value) => { setAsking(undefined); answer(value); }));
  });
  const asked = {
    // Without an AI nothing is read yet, and the topic's page asks for one.
    go: async (characters: number) => !tokenWarning || noAi || ask(false, (onAnswer) => <TokenWarning characters={characters} onAnswer={onAnswer} />),
    purpose: (doubt: Doubt) => ask("", (onAnswer) => <AskPurpose doubt={doubt} onAnswer={onAnswer} />),
  };
  // The list can be longer than what shows of it, and what went wrong must not be further down.
  useEffect(() => { if (!busy) list.current?.querySelector(".adder-part-why")?.scrollIntoView({ block: "nearest" }); }, [busy]);

  const stop = (message: string, field: HTMLElement | null) => { setMissing(message); field?.focus(); };
  const send = async () => {
    if (!text.trim() && !parts.length) return stop("Add a file or some notes first.", notes.current);
    if (named && !called.trim()) return stop("Give the topic a name.", name.current);
    setMissing(undefined);
    const topic = await draft.send(api, asked);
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
      {/* Only its first line shows until the mouse is there, it is being filled in, or something is in it. */}
      {named && <label className={purpose ? "adder-purpose filled" : "adder-purpose"}><span>What this topic is for (optional)<Icon name="down" /></span><input dir="auto" autoComplete="off" maxLength={LONGEST_PURPOSE} placeholder="e.g. university final year coursework" value={purpose} onChange={(e) => draft.say(e.target.value)} /></label>}
      {/* It isn't disabled while busy, because it would lose the focus. A second press does nothing. */}
      <button className="adder-go" aria-disabled={busy}>{reading ? "Reading it" : busy ? "Adding" : action}</button>
    </footer>
    {dragging && <div className="adder-drop">Drop to add</div>}
  </form>
  {asking}</>;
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
