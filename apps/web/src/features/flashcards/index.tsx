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
import { groupCards, inOrder, notKnown, type NamedCard } from "./cards.ts";
import { Deck } from "./deck.tsx";
import { CardList } from "./list.tsx";
import { useBare } from "./use-bare.ts";
import { useMarks } from "./use-marks.ts";
import { useMouse } from "./use-mouse.ts";
import { WriteCard } from "./write-card.tsx";
import "./flashcards.css";

const VIEWS = [{ value: "deck", label: "Deck" }, { value: "all", label: "All cards" }] as const;

/** What is on screen. It is kept, so a student who looks something up in another tab comes back to the same card. */
interface Place { view: "deck" | "all"; /** Empty for all of them. */ category: string; /** Card ids, while shuffled. */ order?: string[] | undefined; /** Empty for the first one. */ card: string; /** The ids of the cards that the student wants to go over again, and only those. */ only?: string[] | undefined }
const START: Place = { view: "deck", category: "", card: "" };

export function Flashcards({ topic, reload }: TabProps) {
  const api = useApi();
  const [rewrites] = useRewrites(topic.id), { marks, mark } = useMarks(topic.id), [writing, setWriting] = useState<"new" | NamedCard>();
  const load = useLoad(async () => inUse(await api.cards(topic.id)), topic.id, `${topic.made.cards}/${rewrites}`);
  const [{ view, category, order, card, only }, setPlace] = useKept(`flashcards/${topic.id}`, START);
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
      const chosen = one ? [one] : groups, whole = chosen.flatMap((g) => g.cards), some = only && whole.filter((c) => only.includes(c.id));
      // Without any left of those, as in another category, the whole deck is there again.
      const deck = some?.length ? some : whole, left = notKnown(whole, marks), again = Boolean(some?.length);
      if (!deck.length) return <NotReady topic={topic} reload={reload} what="flashcards" />;
      return <>
        {!alone && <div className="flashcards-choices">
          {groups.length > 1 && <select className="field" aria-label="Category" value={one?.id ?? ""} onChange={(e) => change({ category: e.target.value, card: "", only: undefined })}><option value="">All categories</option>{groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>}
          {view === "deck" && (again || (left.length > 0 && left.length < whole.length)) && <Button icon="flag" aria-pressed={again} onClick={() => change({ only: again ? undefined : left.map((c) => c.id), card: "" })}>{again ? `Still to learn (${deck.length})` : `Still to learn (${left.length})`}</Button>}
          {view === "deck" && <Button icon="shuffle" aria-pressed={!!order} onClick={() => change({ order: order ? undefined : mix(cards), card: "" })}>Shuffle</Button>}
          <Choice legend="View" options={VIEWS} value={view} onChange={(next) => change({ view: next })} />
        </div>}
        {!alone && <CardList topic={topic} reload={reload} list={list} marks={marks} groups={chosen} shuffled={order && inOrder(deck, order)} current={view === "deck" ? card : ""} category={category} onGo={(id) => change({ view: "deck", card: id, only: only?.includes(id) ? only : undefined })} onRefresh={() => change({ view: "deck", order: mix(cards), card: "", only: undefined })} />}
        {view === "deck" ? <Deck key={`${category}/${again}`} marks={marks} onMark={mark} onMissed={(missed) => change({ only: missed.map((c) => c.id), card: "" })} onEdit={setWriting} onWrite={() => setWriting("new")} alone={alone} onAlone={setBare} cards={order ? inOrder(deck, order) : deck} current={card} onShow={(id) => change({ card: id })} /> : <AllCards groups={chosen} marks={marks} onEdit={setWriting} onWrite={() => setWriting("new")} />}
      </>;
    }}</Await>
    {writing && <WriteCard topic={topic} card={writing === "new" ? undefined : writing} concept={load.data?.find((c) => c.id === card)?.conceptId} onClose={() => setWriting(undefined)} onDone={(saved) => {
      // At once, because the deck only stays on a card that it has.
      if (saved) load.set([...(load.data ?? []).filter((c) => c.id !== saved.id), saved]);
      if (saved && writing === "new") change({ view: "deck", card: saved.id, category: "", only: undefined });
      load.reload();
      reload();
    }} />}
  </Page></div>;
}
