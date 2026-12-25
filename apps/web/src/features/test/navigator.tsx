import { Icon } from "../../ui/index.tsx";

export interface PaperItem { number: number; answered: boolean; flagged: boolean }

/** Every question by number: filled in once it has an answer, with a flag on those to come back to. */
export function Navigator({ items, onGo }: { items: readonly PaperItem[]; onGo: (number: number) => void }) {
  return <nav className="test-navigator" aria-label="Questions">{items.map(({ number, answered, flagged }) =>
    <button key={number} type="button" className={answered ? "answered" : ""} aria-label={`Question ${number}, ${answered ? "answered" : "blank"}${flagged ? ", flagged" : ""}`} onClick={() => onGo(number)}>{number}{flagged && <Icon name="flag" size={12} />}</button>)}</nav>;
}
