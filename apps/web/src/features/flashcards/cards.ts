import type { Card, CardMarks, Outline } from "@snow/shared";

export interface NamedCard extends Card { concept: string }
export interface CardGroup { id: string; name: string; cards: NamedCard[] }

/** Cards by category, in the order the topic is learned. Categories without cards are left out. */
export function groupCards(cards: readonly Card[], outline: Outline): CardGroup[] {
  const byConcept = Map.groupBy(cards, (c) => c.conceptId);
  return outline.categories
    .map(({ id, name, concepts }) => ({ id, name, cards: concepts.flatMap((x) => (byConcept.get(x.id) ?? []).map((c) => ({ ...c, concept: x.name }))) }))
    .filter((group) => group.cards.length);
}

/** Puts cards in a shuffled `order` of ids. Cards made since the shuffle go to the end, so the rest of the deck stays as it was. */
export function inOrder<T extends Card>(cards: readonly T[], order: readonly string[]): T[] {
  const place = new Map(order.map((id, i) => [id, i]));
  const at = (card: T) => place.get(card.id) ?? order.length;
  return [...cards].sort((a, b) => at(a) - at(b));
}

/** Without capitals and accents, so "Dijkstra" finds "dijkstra" and "cafe" finds "café". */
const plain = (text: string) => text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();

/** Groups holding only the cards with every word of the search in their question, answer or concept. */
export function searchCards(groups: readonly CardGroup[], search: string): CardGroup[] {
  const words = plain(search).split(/\s+/).filter(Boolean);
  const matches = (card: NamedCard) => { const text = plain(`${card.front}\n${card.back}\n${card.concept}`); return words.every((word) => text.includes(word)); };
  return groups.map((group) => ({ ...group, cards: group.cards.filter(matches) })).filter((group) => group.cards.length);
}

/** What a student doesn't know yet: what they missed, and what they haven't said anything about. */
export const notKnown = <T extends Card>(cards: readonly T[], marks: CardMarks): T[] => cards.filter((card) => marks[card.id] !== "known");
