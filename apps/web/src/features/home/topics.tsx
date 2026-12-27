import { useState } from "react";
import type { Folder, TopicSummary } from "@slate/shared";
import { useApi } from "../../app/api-context.tsx";
import { byFolder } from "../../app/by-folder.ts";
import { colorNames } from "../../app/color-names.ts";
import { Link } from "../../app/router.tsx";
import { useSettings } from "../../app/settings.tsx";
import { useAction, useLoad, useRepeat } from "../../app/use-load.ts";
import { usePerry } from "../../app/use-perry.ts";
import { Await, Button, Notice } from "../../ui/index.tsx";
import { PerrySays } from "../../ui/perry/index.tsx";
import { DeleteTopic } from "../material/delete-topic.tsx";
import { draftFor, topicName, useDraft } from "../material/draft.ts";
import { DropPlace } from "./drag.tsx";
import { EditFolder, FolderHead, NewFolder } from "./folders.tsx";
import { OnItsProgress, Tile } from "./tile.tsx";

const POLL_MS = 5000;

/** Every topic, as a grid or a list, with the folders first. */
export function Topics() {
  const api = useApi(), { settings: { topicView, closedFolders }, change } = useSettings();
  const load = useLoad(() => Promise.all([api.topics(), api.folders()]), "topics"), { data, reload } = load;
  useRepeat(reload, POLL_MS, Boolean(data?.[0].some((t) => t.state === "running")));
  const [asking, setAsking] = useState<"new" | Folder>(), done = () => { setAsking(undefined); reload(); };
  const [deleting, setDeleting] = useState<TopicSummary>();
  const move = useAction(async (topic: string, folder: string) => { await api.changeTopic(topic, { folder }); reload(); });
  const toggle = (id: string) => change({ closedFolders: closedFolders.includes(id) ? closedFolders.filter((other) => other !== id) : [...closedFolders, id] });
  const { mood, says } = usePerry();
  const other = topicView === "grid" ? "list" : "grid";

  return <section className="home-topics">
    <header className="row"><h2>Your topics</h2>{Boolean(data?.[0].length || data?.[1].length) && <div className="row push"><Button look="quiet" icon="folder" onClick={() => setAsking("new")}>New folder</Button><Button look="quiet" icon={other === "grid" ? "topics" : "list"} onClick={() => change({ topicView: other })}>Show as a {other}</Button></div>}</header>
    {says && <PerrySays mood={mood}>{says}</PerrySays>}
    <Hint topic={data?.[0][0]} />
    {move.error && <Notice role="alert">{move.error}</Notice>}
    <Await load={load}>{([topics, folders]) => {
      if (!topics.length && !folders.length) return <None />;
      const { filled, loose } = byFolder(topics, folders);
      const tiles = (inside: TopicSummary[]) => <ul className={`home-${topicView}`}>{inside.map((topic) => <li key={topic.id}><Tile topic={topic} folders={folders} size={topicView === "grid" ? 96 : 48} onMove={(folder) => void move.run(topic.id, folder)} onDelete={() => setDeleting(topic)} /></li>)}</ul>;
      if (!folders.length) return tiles(loose);
      return <>
        {filled.map(({ folder, topics: inside }) => {
          const open = !closedFolders.includes(folder.id);
          return <DropPlace key={folder.id} onDrop={(topic) => void move.run(topic, folder.id)}>
            <FolderHead folder={folder} count={inside.length} open={open} onToggle={() => toggle(folder.id)} onEdit={() => setAsking(folder)} />
            {open && (inside.length ? tiles(inside) : <p className="soft">Nothing in here yet. Drag a topic onto this folder, or use the folder button beside a topic.</p>)}
          </DropPlace>;
        })}
        {loose.length > 0 && <DropPlace onDrop={(topic) => void move.run(topic, "")}><h3>Not in a folder</h3>{tiles(loose)}</DropPlace>}
      </>;
    }}</Await>
    {deleting && <DeleteTopic topic={deleting} onDeleted={() => { setDeleting(undefined); reload(); }} onClose={() => setDeleting(undefined)} />}
    {asking === "new" && <NewFolder onDone={done} />}
    {asking && asking !== "new" && <EditFolder folder={asking} onDone={done} />}
  </section>;
}

/** slate.md is the same in every topic, so any of them will do. */
function Hint({ topic }: { topic: TopicSummary | undefined }) {
  return <p className="soft small">hint: check out {topic ? <Link to={{ screen: "topic", topic: topic.id, tab: "slate-md" }}>slate.md</Link> : "slate.md"}</p>;
}

/** Nothing to list yet, so this shows what will be here, with the creature of the topic that is being named above. */
function None() {
  const name = topicName(useDraft(draftFor())).trim() || "New topic", { learned, ahead } = colorNames(useSettings().settings.colors);
  return <div className="home-none">
    <p>Each topic gets a creature of its own. It turns from {ahead} to {learned} as you cover what is in the topic.</p>
    <div className="home-none-stages">{[0, 4, 8, 12].map((covered) => <div key={covered}><OnItsProgress name={name} covered={covered} total={12} size={96} /></div>)}</div>
  </div>;
}
