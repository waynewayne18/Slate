import type { TopicSummary } from "@slate/shared";
import { useApi } from "../../app/api-context.tsx";
import { colorNames } from "../../app/color-names.ts";
import { Link } from "../../app/router.tsx";
import { useSettings } from "../../app/settings.tsx";
import { useLoad, useRepeat } from "../../app/use-load.ts";
import { Await, Blocks, Button, Creature } from "../../ui/index.tsx";
import { draftFor, topicName, useDraft } from "../material/draft.ts";

const POLL_MS = 5000;

/** Every topic, as a grid or a list. */
export function Topics() {
  const api = useApi(), { settings: { topicView }, change } = useSettings();
  const load = useLoad(api.topics, "topics");
  useRepeat(load.reload, POLL_MS, Boolean(load.data?.some((t) => t.state === "running")));
  const other = topicView === "grid" ? "list" : "grid";
  return <section className="home-topics">
    <header className="row"><h2>Your topics</h2>{Boolean(load.data?.length) && <Button className="push" look="quiet" icon={other === "grid" ? "topics" : "list"} onClick={() => change({ topicView: other })}>Show as a {other}</Button>}</header>
    <Await load={load}>{(topics) => topics.length ? <ul className={`home-${topicView}`}>{topics.map((topic) => <li key={topic.id}><Topic topic={topic} size={topicView === "grid" ? 96 : 48} /></li>)}</ul> : <None />}</Await>
  </section>;
}

function Topic({ topic: { id, name, state, sources, coverage: { covered, total } }, size }: { topic: TopicSummary; size: number }) {
  const status = state === "running" ? "Still being prepared" : state === "failed" ? "Preparing stopped" : total ? `${covered} of ${total} concepts covered` : sources ? "Not prepared yet" : "No material yet";
  return <Link className="home-topic" to={{ screen: "topic", topic: id, tab: "" }}>
    <OnItsProgress name={name} covered={covered} total={total} size={size} />
    <strong title={name}><bdi>{name}</bdi></strong>
    <span className="home-status">{status}</span>
  </Link>;
}

/** A creature standing on the blocks that show how much of its topic is covered. The words beside it say the same. */
const OnItsProgress = ({ name, covered, total, size }: { name: string; covered: number; total: number; size: number }) => <><Creature name={name} fill={total ? covered / total : 0} size={size} /><span className="home-blocks" aria-hidden="true"><Blocks value={covered} max={total} label="" /></span></>;

/** Nothing to list yet, so this shows what will be here, with the creature of the topic that is being named above. */
function None() {
  const name = topicName(useDraft(draftFor())).trim() || "New topic", { learned, ahead } = colorNames(useSettings().settings.colors);
  return <div className="home-none">
    <p>Each topic gets a creature of its own. It turns from {ahead} to {learned} as you cover what is in the topic.</p>
    <div className="home-none-stages">{[0, 4, 8, 12].map((covered) => <div key={covered}><OnItsProgress name={name} covered={covered} total={12} size={96} /></div>)}</div>
  </div>;
}
