import { Link } from "../../app/router.tsx";
import { MoreButton, MoreNews } from "../more/index.tsx";
import type { TabProps } from "../tabs.ts";

/** How much there is to study with, each number leading to its tab, and a way to get more. */
export function Made({ topic, reload }: TabProps) {
  const { questions, cards, notes } = topic.made;
  const made = [
    { count: questions, one: "question", many: "questions", tab: "smart" },
    { count: cards, one: "flashcard", many: "flashcards", tab: "flashcards" },
    { count: notes, one: "section of notes", many: "sections of notes", tab: "revise" },
  ];
  return <section className="stack">
    <h2>What your AI has made</h2>
    <ul className="material-made">{made.map(({ count, one, many, tab }) => <li key={tab}><Link to={{ screen: "topic", topic: topic.id, tab }}><strong>{count}</strong> {count === 1 ? one : many}</Link></li>)}</ul>
    <MoreNews topic={topic} reload={reload} />
    <div className="row"><MoreButton topic={topic} reload={reload} what="cards" label="Make new flashcards or questions" /></div>
  </section>;
}
