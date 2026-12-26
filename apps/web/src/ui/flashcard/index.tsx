import type { Card } from "@slate/shared";
import { Prose } from "../prose.tsx";
import "./flashcard.css";

interface FlashcardProps {
  card: Pick<Card, "id" | "front" | "back">;
  flipped: boolean;
  /** A click on the card. The card itself only answers the mouse, so give the screen a button and a key that do the same. */
  onFlip: () => void;
  /** What the card is about, such as its concept. */
  label?: string | undefined;
}

/** One flashcard, with one colour for the front and the other for the answer. It is as tall as its longer side, so turning it moves nothing around it. */
export function Flashcard({ card, flipped, onFlip, label }: FlashcardProps) {
  // Dragging over text to select it ends in a click too, and that shouldn't turn the card.
  const click = () => { if (!getSelection()?.toString()) onFlip(); };
  // The key gives each card new sides. Otherwise the next card would turn back from its answer and give it away.
  return <div className="flashcard" onClick={click} aria-live="polite">
    <div key={card.id} className={flipped ? "flashcard-sides flipped" : "flashcard-sides"}>
      <Side side="front" name="Flashcard" text={card.front} label={label} away={flipped} />
      <Side side="back" name="Answer" text={card.back} label={label} away={!flipped} />
    </div>
  </div>;
}

function Side({ side, name, text, label, away }: { side: "front" | "back"; name: string; text: string; label: string | undefined; away: boolean }) {
  return <div className={`flashcard-side ${side}`} inert={away}>
    <div className="flashcard-top"><span>{name}</span><span>{label}</span></div>
    <div className="flashcard-text"><Prose text={text} className={size(text)} /></div>
  </div>;
}

/** The shorter the text, the larger it is set. Code and lists need the room, however short they are. */
const size = (text: string) => text.length > 160 || text.includes("```") || text.split("\n").length > 3 ? "" : text.length > 70 ? "medium" : "short";
