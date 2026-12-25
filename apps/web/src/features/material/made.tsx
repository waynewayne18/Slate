import type { TopicDetail } from "@slate/shared";
import { useApi } from "../../app/api-context.tsx";
import { Link } from "../../app/router.tsx";
import { useLoad } from "../../app/use-load.ts";
import { Await } from "../../ui/index.tsx";

/** How much there is to study with, each number leading to its tab. */
export function Made({ topic: { id, build } }: { topic: TopicDetail }) {
  const api = useApi();
  const load = useLoad(async () => {
    const [questions, cards, notes] = await Promise.all([api.questions(id), api.cards(id), api.notes(id)]);
    return [
      { count: questions.length, one: "question", many: "questions", tab: "smart" },
      { count: cards.length, one: "flashcard", many: "flashcards", tab: "flashcards" },
      { count: notes.length, one: "section of notes", many: "sections of notes", tab: "revise" },
    ];
  }, `made/${id}`, `${build.state}/${build.done}`);
  return <section className="stack">
    <h2>What your AI has made</h2>
    <Await load={load}>{(made) => <ul className="material-made">{made.map(({ count, one, many, tab }) => <li key={tab}><Link to={{ screen: "topic", topic: id, tab }}><strong>{count}</strong> {count === 1 ? one : many}</Link></li>)}</ul>}</Await>
  </section>;
}
