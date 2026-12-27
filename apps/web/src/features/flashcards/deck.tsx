import { useEffect, useRef, useState, type TouchEvent } from "react";
import { useKeys } from "../../app/use-keys.ts";
import { Flashcard } from "../../ui/flashcard/index.tsx";
import { Blocks, Button } from "../../ui/index.tsx";
import { Rate } from "../../ui/rate/index.tsx";
import type { NamedCard } from "./cards.ts";

const MOST_BLOCKS = 24;

/** How far a finger has to go sideways to change the card, in pixels. */
const SWIPE = 50;

/** The cards one at a time. `current` is a card's id, or empty to begin with the first. With `alone` there is only the card, and the mouse, the keys and a finger still work. */
export function Deck({ cards, current, alone, onAlone, onShow }: { cards: NamedCard[]; current: string; alone: boolean; onAlone: (alone: boolean) => void; onShow: (id: string) => void }) {
  const [turned, setTurned] = useState("");
  const at = Math.max(0, cards.findIndex((c) => c.id === current));
  const card = cards[at]!, total = cards.length, flipped = turned === card.id;
  // Holding on to the card and not its number keeps it on screen when others are added before it.
  useEffect(() => { if (card.id !== current) onShow(card.id); }, [card.id, current, onShow]);
  const flip = () => setTurned(flipped ? "" : card.id);
  const show = (next: NamedCard | undefined) => { if (next) { onShow(next.id); setTurned(""); } };
  const previous = () => show(cards[at - 1]), next = () => show(cards[at + 1]);
  useKeys({ " ": flip, ArrowLeft: previous, ArrowRight: next, Escape: alone ? () => onAlone(false) : undefined });

  const finger = useRef<{ x: number; y: number }>(undefined);
  const swipe = {
    onTouchStart: ({ touches }: TouchEvent) => { const one = touches[0]!; finger.current = touches.length === 1 ? { x: one.clientX, y: one.clientY } : undefined; },
    onTouchEnd: ({ changedTouches }: TouchEvent) => {
      const from = finger.current, to = changedTouches[0]!;
      if (!from || Math.abs(to.clientX - from.x) < Math.max(SWIPE, 2 * Math.abs(to.clientY - from.y)) || getSelection()?.toString()) return;
      if (to.clientX < from.x) next(); else previous();
    },
  };

  return <div className="flashcards-deck" {...swipe}>
    <div className="flashcards-place">{!alone && <><strong>{at + 1} of {total}</strong><Blocks value={at + 1} max={total} count={Math.min(total, MOST_BLOCKS)} label={`Card ${at + 1} of ${total}`} /></>}<Button look="quiet" icon={alone ? "shut" : "eye"} aria-pressed={alone} aria-label={alone ? "Show everything again" : "Show only the card"} onClick={() => onAlone(!alone)} /></div>
    <Flashcard card={card} flipped={flipped} onFlip={flip} label={card.concept} />
    {!alone && <><div className="flashcards-moves">
      <Button icon="previous" aria-label="Previous card" disabled={at === 0} onClick={previous} />
      <Button look="primary" className={flipped ? "to-question" : ""} onClick={flip}>{flipped ? "Show the question" : "Show the answer"}</Button>
      {at === total - 1 && total > 1 ? <Button onClick={() => show(cards[0])}>Start again</Button> : <Button icon="next" aria-label="Next card" disabled={total === 1} onClick={next} />}
    </div>
    {flipped && <Rate key={card.id} what="cards" id={card.id} text={`${card.front}\n\n${card.back}`} />}
    <p className="flashcards-keys soft small">Space turns the card. The left and right arrow keys move through the deck. The eye hides everything but the card and Esc brings it back.</p></>}
  </div>;
}
