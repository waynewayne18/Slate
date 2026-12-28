import { useState } from "react";
import type { Card, TopicDetail } from "@snow/shared";
import { useApi } from "../../app/api-context.tsx";
import { useAction } from "../../app/use-load.ts";
import { Button, Dialog } from "../../ui/index.tsx";
import { ProblemNotice } from "../../ui/question/index.tsx";

interface WriteCardProps {
  topic: TopicDetail;
  /** The one to change. Without it, this writes a new one. */
  card?: Card | undefined;
  /** The concept that a new one starts on. */
  concept?: string | undefined;
  /** Gets the card that was saved, or nothing once it is deleted. */
  onDone: (saved?: Card) => void;
  onClose: () => void;
}

/** A card in the student's own words. It uses no AI. */
export const WriteCard = ({ onClose, onDone, ...rest }: WriteCardProps) => <Dialog title={rest.card ? "Edit this flashcard" : "Write a flashcard"} onClose={onClose}>{(close) => <Form {...rest} close={close} onDone={(saved) => { onDone(saved); close(); }} />}</Dialog>;

function Form({ topic, card, concept, onDone, close }: Omit<WriteCardProps, "onClose"> & { close: () => void }) {
  const api = useApi(), { categories } = topic.outline;
  const [conceptId, setConcept] = useState(card?.conceptId ?? concept ?? categories[0]?.concepts[0]?.id ?? "");
  const [front, setFront] = useState(card?.front ?? ""), [back, setBack] = useState(card?.back ?? ""), [removing, setRemoving] = useState(false);
  const save = useAction(async () => onDone(await api.saveCard(topic.id, { conceptId, front: front.trim(), back: back.trim(), ...(card ? { id: card.id } : {}) })));
  const remove = useAction(async () => { await api.removeCard(topic.id, card!.id); onDone(); });
  const busy = save.busy || remove.busy, problem = save.problem ?? remove.problem;
  return <form className="stack" onSubmit={(e) => { e.preventDefault(); void save.run(); }}>
    {!card && <label className="labelled">What it's about<select className="field" value={conceptId} onChange={(e) => setConcept(e.target.value)}>{categories.map((c) => <optgroup key={c.id} label={c.name}>{c.concepts.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</optgroup>)}</select></label>}
    <label className="labelled">Question<textarea className="field" dir="auto" rows={3} maxLength={10_000} value={front} onChange={(e) => setFront(e.target.value)} /></label>
    <label className="labelled">Answer<textarea className="field" dir="auto" rows={4} maxLength={10_000} value={back} onChange={(e) => setBack(e.target.value)} /></label>
    <p className="soft small">Ask for one thing and keep the answer short. Then you either know it or you don't.</p>
    {problem && <ProblemNotice problem={problem} />}
    <div className="row"><Button type="submit" look="primary" disabled={busy || !front.trim() || !back.trim()}>Save</Button><Button onClick={close}>Cancel</Button>
      {card && <Button look="quiet" icon="remove" className="push" disabled={busy} onClick={() => (removing ? void remove.run() : setRemoving(true))}>{removing ? "Yes, delete it" : "Delete"}</Button>}</div>
  </form>;
}
