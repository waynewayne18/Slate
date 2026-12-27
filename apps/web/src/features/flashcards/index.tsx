import { useState } from "react";
import { shuffle } from "@snow/engine";
import { inUse, type Card } from "@snow/shared";
import { useRatings } from "../../app/ratings.tsx";
import { useApi } from "../../app/api-context.tsx";
import { saveFile } from "../../app/save-file.ts";
import { useKept } from "../../app/use-kept.ts";
import { useAction, useLoad } from "../../app/use-load.ts";
import { useRewrites } from "../../app/use-rewrites.ts";
import { Await, Button, Choice, Notice, Page } from "../../ui/index.tsx";
import { SideListButton, useSideList } from "../../ui/side-list/index.tsx";
import { MoreButton, MoreNews } from "../more/index.tsx";
import { NotReady } from "../not-ready.tsx";
import type { TabProps } from "../tabs.ts";
import { AllCards } from "./all-cards.tsx";
import { groupCards, inOrder } from "./cards.ts";
import { Deck } from "./deck.tsx";
import { CardList } from "./list.tsx";
import { useBare } from "./use-bare.ts";
import { useMouse } from "./use-mouse.ts";
import "./flashcards.css";

const VIEWS = [{ value: "deck", label: "Deck" }, { value: "all", label: "All cards" }] as const;

/** What is on screen. It is kept, so a student who looks something up in another tab comes back to the same card. */
interface Place { view: "deck" | "all"; /** Empty for all of them. */ category: string; /** Card ids, while shuffled. */ order?: string[] | undefined; /** Empty for the first one. */ card: string }
const START: Place = { view: "deck", category: "", card: "" };

export function Flashcards({ topic, reload }: TabProps) {
  const api = useApi();
  const load = useLoad(async () => inUse(await api.cards(topic.id)), topic.id, `${topic.made.cards}/${useRewrites(topic.id)[0]}`);
  const [{ view, category, order, card }, setPlace] = useKept(`flashcards/${topic.id}`, START);
  const change = (patch: Partial<Place>) => setPlace((place) => ({ ...place, ...patch }));
  const ratings = useRatings();
  /** One with a thumbs down stays until the student moves on, so that they can say why. */
  const wanted = (one: Card) => one.id === card || ratings?.of("cards", one.id)?.good !== false;
  const [bare, setBare] = useBare(), alone = bare && view === "deck" && Boolean(load.data?.length);
  const [saved, setSaved] = useState(false), list = useSideList();
  const mix = (cards: readonly Card[]) => shuffle(cards, Math.random).map((c) => c.id);
  const download = useAction(async () => { saveFile(await api.exportCards(topic.id)); setSaved(true); });

  return <div {...useMouse()} className={alone ? "flashcards-bare" : undefined}><Page title="Flashcards" actions={load.data?.length && !alone ? <><SideListButton list={list}>All flashcards</SideListButton><MoreButton key={category} topic={topic} reload={reload} what="cards" category={category} /><Button icon="download" title="For Anki, Quizlet or Excel" disabled={download.busy} onClick={download.run}>Download</Button></> : null}>
    {!alone && <MoreNews topic={topic} reload={reload} here="cards" />}
    {download.error && <Notice role="alert">{download.error}</Notice>}
    {saved && !alone && <Notice><div className="row"><span className="grow">Saved. In Anki open it with File and then Import. For Quizlet open it in Excel and copy both columns into Import.</span><Button look="quiet" icon="close" aria-label="Close this message" onClick={() => setSaved(false)} /></div></Notice>}
    <Await load={load}>{(all) => {
      const cards = all.filter(wanted);
      const groups = groupCards(cards, topic.outline), one = groups.find((g) => g.id === category);
      const chosen = one ? [one] : groups, deck = chosen.flatMap((g) => g.cards);
      if (!deck.length) return <NotReady topic={topic} reload={reload} what="flashcards" />;
      return <>
        {!alone && <div className="flashcards-choices">
          {groups.length > 1 && <select className="field" aria-label="Category" value={one?.id ?? ""} onChange={(e) => change({ category: e.target.value, card: "" })}><option value="">All categories</option>{groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>}
          {view === "deck" && <Button icon="shuffle" aria-pressed={!!order} onClick={() => change({ order: order ? undefined : mix(cards), card: "" })}>Shuffle</Button>}
          <Choice legend="View" options={VIEWS} value={view} onChange={(next) => change({ view: next })} />
        </div>}
        {!alone && <CardList topic={topic} reload={reload} list={list} groups={chosen} shuffled={order && inOrder(deck, order)} current={view === "deck" ? card : ""} category={category} onGo={(id) => change({ view: "deck", card: id })} onRefresh={() => change({ view: "deck", order: mix(cards), card: "" })} />}
        {view === "deck" ? <Deck alone={alone} onAlone={setBare} cards={order ? inOrder(deck, order) : deck} current={card} onShow={(id) => change({ card: id })} /> : <AllCards groups={chosen} />}
      </>;
    }}</Await>
  </Page></div>;
}
