import { useEffect, useRef, useState, type TouchEvent } from "react";
import { useKeys } from "../../app/use-keys.ts";
import { Flashcard } from "../../ui/flashcard/index.tsx";
import { Blocks, Button } from "../../ui/index.tsx";
import { Rate } from "../../ui/rate/index.tsx";
import type { CardMarks } from "@snow/shared";
import { notKnown, type NamedCard } from "./cards.ts";

const MOST_BLOCKS = 24;

/** How far a finger has to go sideways to change the card, in pixels. */
const SWIPE = 50;

interface DeckProps {
  cards: NamedCard[]; current: string; marks: CardMarks; alone: boolean;
  onMark: (id: string, known: boolean) => void;
  /** Goes through only these once more. */
  onMissed: (cards: NamedCard[]) => void;
  onEdit: (card: NamedCard) => void; onWrite: () => void; onAlone: (alone: boolean) => void; onShow: (id: string) => void;
}

/** The cards one at a time. `current` is a card's id, or empty to begin with the first. With `alone` there is only the card, and the mouse, the keys and a finger still work. */
export function Deck({ cards, current, marks, alone, onMark, onMissed, onEdit, onWrite, onAlone, onShow }: DeckProps) {
  const [turned, setTurned] = useState(""), [over, setOver] = useState(false);
  const at = Math.max(0, cards.findIndex((c) => c.id === current));
  const card = cards[at]!, total = cards.length, flipped = turned === card.id;
  // Holding on to the card and not its number keeps it on screen when others are added before it.
  useEffect(() => { if (card.id !== current) onShow(card.id); }, [card.id, current, onShow]);
  const flip = () => setTurned(flipped ? "" : card.id);
  const show = (next: NamedCard | undefined) => { if (next) { onShow(next.id); setTurned(""); } };
  /** The student says whether they knew it, and the next card comes by itself. */
  const mark = (known: boolean) => { onMark(card.id, known); if (at === total - 1) { setTurned(""); setOver(true); } else next(); };
  const previous = () => show(cards[at - 1]), next = () => show(cards[at + 1]);
  useKeys(over ? {} : { " ": flip, "1": flipped ? () => mark(false) : undefined, "2": flipped ? () => mark(true) : undefined, ArrowLeft: previous, ArrowRight: next, Escape: alone ? () => onAlone(false) : undefined });

  const finger = useRef<{ x: number; y: number }>(undefined);
  const swipe = {
    onTouchStart: ({ touches }: TouchEvent) => { const one = touches[0]!; finger.current = touches.length === 1 ? { x: one.clientX, y: one.clientY } : undefined; },
    onTouchEnd: ({ changedTouches }: TouchEvent) => {
      const from = finger.current, to = changedTouches[0]!;
      if (!from || Math.abs(to.clientX - from.x) < Math.max(SWIPE, 2 * Math.abs(to.clientY - from.y)) || getSelection()?.toString()) return;
      if (to.clientX < from.x) next(); else previous();
    },
  };

  if (over) return <Over cards={cards} marks={marks} onMissed={(missed) => { setOver(false); onMissed(missed); }} onAgain={() => { setOver(false); show(cards[0]); }} />;
  return <div className="flashcards-deck" {...swipe}>
    <div className="flashcards-place">{!alone && <><strong>{at + 1} of {total}</strong><Blocks value={at + 1} max={total} count={Math.min(total, MOST_BLOCKS)} label={`Card ${at + 1} of ${total}`} /></>}<Button look="quiet" icon={alone ? "shut" : "eye"} aria-pressed={alone} aria-label={alone ? "Show everything again" : "Show only the card"} onClick={() => onAlone(!alone)} /></div>
    <Flashcard card={card} flipped={flipped} onFlip={flip} label={card.concept} />
    {!alone && <><div className="flashcards-moves">
      <Button icon="previous" aria-label="Previous card" disabled={at === 0} onClick={previous} />
      {flipped ? <div className="flashcards-knew" role="group" aria-label="Did you know it?"><Button icon="close" onClick={() => mark(false)}>Not yet</Button><Button look="primary" icon="tick" onClick={() => mark(true)}>Got it</Button></div>
        : <Button look="primary" onClick={flip}>Show the answer</Button>}
      {at === total - 1 && total > 1 ? <Button onClick={() => show(cards[0])}>Start again</Button> : <Button icon="next" aria-label="Next card" disabled={total === 1} onClick={next} />}
    </div>
    <div className="flashcards-about">{flipped && <Rate key={card.id} what="cards" id={card.id} text={`${card.front}\n\n${card.back}`} />}<div className="flashcards-own"><Button look="quiet" icon="edit" onClick={() => onEdit(card)}>Edit</Button><Button look="quiet" icon="plus" onClick={onWrite}>Write your own</Button></div></div>
    <p className="flashcards-keys soft small">Space turns the card. Then 1 means not yet and 2 means got it. The left and right arrow keys move through the deck. The eye hides everything but the card and Esc brings it back.</p></>}
  </div>;
}

/** After the last card: how it went, and what to do with that. */
function Over({ cards, marks, onMissed, onAgain }: { cards: NamedCard[]; marks: CardMarks; onMissed: (missed: NamedCard[]) => void; onAgain: () => void }) {
  const left = notKnown(cards, marks), known = cards.length - left.length;
  return <section className="flashcards-over" aria-live="polite">
    <h2>{left.length ? `You knew ${known} of ${cards.length}` : cards.length === 1 ? "You knew it" : `You knew all ${cards.length}`}</h2>
    <Blocks value={known} max={cards.length} count={Math.min(cards.length, MOST_BLOCKS)} label={`${known} of ${cards.length} cards known`} />
    <p className="soft">{left.length ? "Go over the rest now while you remember what tripped you up. Then come back to the whole deck another day." : "Come back to them another day. It's harder then and that is what makes them stick."}</p>
    <div className="row">{left.length > 0 && <Button look="primary" onClick={() => onMissed(left)}>{left.length === 1 ? "Go over the last one" : `Go over the other ${left.length}`}</Button>}<Button look={left.length ? undefined : "primary"} onClick={onAgain}>Start again</Button></div>
  </section>;
}
