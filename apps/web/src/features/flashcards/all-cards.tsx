import { useState } from "react";
import { Prose } from "../../ui/index.tsx";
import { searchCards, type CardGroup } from "./cards.ts";

/** Every card with its answer showing, to scan or search. */
export function AllCards({ groups }: { groups: CardGroup[] }) {
  const [search, setSearch] = useState("");
  const found = searchCards(groups, search);
  const count = (list: CardGroup[]) => list.reduce((n, g) => n + g.cards.length, 0);
  const total = count(groups), left = count(found);
  return <div className="flashcards-all">
    <div className="flashcards-search">
      <label className="labelled">Search the cards<input className="field" type="search" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
      <p className="soft" role="status">{search.trim() ? `${left} of ${total} cards` : `${total} ${total === 1 ? "card" : "cards"}`}</p>
    </div>
    {found.length ? found.map((group) => <section key={group.id} className="flashcards-group">
      <h2>{group.name}</h2>
      <dl>{group.cards.map((card) => <div key={card.id}><dt><Prose text={card.front} /></dt><dd><Prose text={card.back} /></dd></div>)}</dl>
    </section>) : <p>No card has all of those words. Try fewer, or part of a word.</p>}
  </div>;
}
