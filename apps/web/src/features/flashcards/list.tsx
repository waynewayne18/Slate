import type { CardMarks } from "@snow/shared";
import { Button } from "../../ui/index.tsx";
import { SideList, type SideListState } from "../../ui/side-list/index.tsx";
import { MoreButton } from "../more/index.tsx";
import type { TabProps } from "../tabs.ts";
import type { CardGroup, NamedCard } from "./cards.ts";

interface CardListProps extends TabProps { list: SideListState; marks: CardMarks; groups: readonly CardGroup[]; /** The deck in its own order, while it is shuffled. */ shuffled: readonly NamedCard[] | undefined; current: string; category: string; onGo: (card: string) => void; onRefresh: () => void }

/** Every card by its question, to go to any of them, and what can be done with all of them. */
export function CardList({ topic, reload, list, marks, groups, shuffled, current, category, onGo, onRefresh }: CardListProps) {
  const shown = shuffled ? [{ id: "shuffled", name: "Shuffled", cards: shuffled }] : groups;
  return <SideList list={list} title="Flashcards" lines current={current} onGo={onGo} groups={shown.map(({ id, name, cards }) => ({ id, name, items: cards.map(({ id: card, front }) => ({ id: card, label: front, name: front, done: marks[card] && Number(marks[card] === "known") })) }))}>
    <Button icon="shuffle" onClick={() => { list.bar.change(false); onRefresh(); }}>Refresh flashcards</Button>
    <MoreButton key={category} topic={topic} reload={reload} what="cards" category={category} />
  </SideList>;
}
