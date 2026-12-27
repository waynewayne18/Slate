import { useRef } from "react";
import { flushSync } from "react-dom";
import type { BuildStatus, Folder, TopicSummary } from "@snow/shared";
import { isWaiting, usePrepare } from "../features/prepare.tsx";
import { useBare } from "../features/flashcards/use-bare.ts";
import { pages } from "../features/pages.ts";
import { tabs, type TabProps } from "../features/tabs.ts";
import { Await, Blocks, Icon, Notice } from "../ui/index.tsx";
import { useApi } from "./api-context.tsx";
import { Corner } from "./clock/corner.tsx";
import { ErrorBoundary } from "./error-boundary.tsx";
import { RatingsProvider } from "./ratings.tsx";
import { PAGES } from "./router.tsx";
import { Sidebar, TopicCreature } from "./sidebar.tsx";
import { useSettings } from "./settings.tsx";
import { useEdge } from "./use-edge.ts";
import { useLoad, useRepeat } from "./use-load.ts";
import { timeLeft } from "./time-left.ts";
import { useReading } from "./use-perry.ts";
import { useTitle } from "./use-title.ts";
import "./shell.css";

const POLL_MS = 2500;
const NONE: [TopicSummary[], Folder[]] = [[], []];

/** One topic: the sidebar, how far its preparation has got, and the tab that is open. The pages that aren't about one topic open here too, so the sidebar stays. */
export function Workspace({ topic, tab: tabId }: { topic: string; tab: string }) {
  const api = useApi(), { settings } = useSettings();
  const edge = useEdge(), [bare] = useBare();
  const opener = useRef<HTMLButtonElement>(null), main = useRef<HTMLElement>(null);
  // Perry can have added something since the last tab.
  const load = useLoad(() => api.topic(topic), topic, tabId), detail = load.data;
  const [topics, folders] = useLoad(() => Promise.all([api.topics(), api.folders()]), "topics", `${topic}/${tabId}/${detail?.name}/${detail?.folder}/${detail?.build.state}`).data ?? NONE;
  const running = detail?.build.state === "running";
  useRepeat(load.reload, POLL_MS, running);
  const page = pages.find((p) => p.id === tabId), tab = tabs.find((t) => t.id === tabId) ?? tabs[0]!, { id: open, label } = page ?? tab;
  useReading(!page && Boolean(tab.reading), topic);
  useTitle(label, detail?.name);

  const openByHand = () => {
    flushSync(() => edge.change(true));
    document.querySelector<HTMLElement>("#sidebar [aria-current]")?.focus();
  };
  const choose = () => { edge.change(false); main.current?.focus(); };
  const progress = running && <Underway build={detail.build} />;
  return <div className={settings.sidebarLocked && !(bare && open === "flashcards") ? "workspace locked" : "workspace"}>
    <Sidebar topic={topic} tab={open} topics={topics} folders={folders} edge={edge} opener={opener} onChoose={choose}>{progress}</Sidebar>
    <main ref={main} tabIndex={-1}>
      <div className="topbar">
        <button ref={opener} className="topbar-menu" aria-label={`${detail?.name ?? ""} Open the sidebar`} aria-expanded={edge.open} aria-controls="sidebar" onClick={openByHand}><Icon name="menu" />{detail && <><TopicCreature topic={topics.find((t) => t.id === topic)} size={32} /><strong><bdi>{detail.name}</bdi></strong></>}</button>
        {progress}
        <Corner />
      </div>
      <Await load={load}>{(data) => <>
        <Unprepared topic={data} reload={load.reload} on={open} />
        <RatingsProvider topic={topic}><ErrorBoundary key={`${topic}/${tabId}`}>{page ? <page.Screen /> : <tab.Screen topic={data} reload={load.reload} />}</ErrorBoundary></RatingsProvider>
      </>}</Await>
    </main>
  </div>;
}

/** Kept out of the page's flow, so nothing moves while someone is reading or answering. */
const Underway = ({ build: { step, done, total, secondsLeft } }: { build: BuildStatus }) => <div className="underway"><Blocks value={done} max={total} label={`${done} of ${total} parts ready`} /><span className="soft small">{secondsLeft === undefined ? step : timeLeft(secondsLeft)}</span></div>;

/** Offers to prepare what isn't yet. When nothing is, the tab says so in its middle (see `NotReady`), except on the pages that work without any. */
function Unprepared({ on, ...props }: TabProps & { on: string }) {
  const { build, outline } = props.topic, works = ["material", "timer", "snow-md", "games", ...PAGES].includes(on);
  if (build.state !== "failed" && (build.state === "running" || !isWaiting(props.topic))) return null;
  return (works || outline.categories.length > 0) && <Strip {...props} on={on} />;
}
function Strip({ on, ...props }: TabProps & { on: string }) {
  const { why, actions, missing } = usePrepare(props);
  // Where an AI gets connected it only shows once that is done.
  return !(missing && on === "ai") && <div className="strip"><Notice><div className="row"><span className="grow">{why}</span>{actions}</div></Notice></div>;
}
