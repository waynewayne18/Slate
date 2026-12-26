import type { Folder, TopicSummary } from "@slate/shared";
import { Link } from "../../app/router.tsx";
import { Blocks, Button, Creature, Icon } from "../../ui/index.tsx";
import { startDrag } from "./drag.tsx";

/** One topic. It can be dragged to a folder, and one of the buttons beside it does the same without a mouse. */
export function Tile({ topic: { id, name, state, sources, folder, coverage: { covered, total } }, folders, size, onMove, onDelete }: { topic: TopicSummary; folders: Folder[]; size: number; onMove: (folder: string) => void; onDelete: () => void }) {
  const status = state === "running" ? "Still being prepared" : state === "failed" ? "Preparing stopped" : total ? `${covered} of ${total} concepts covered` : sources ? "Not prepared yet" : "No material yet";
  return <div className="home-tile" onDragStart={(e) => startDrag(e, id)}>
    <Link className="home-topic" to={{ screen: "topic", topic: id, tab: "" }}>
      <OnItsProgress name={name} covered={covered} total={total} size={size} />
      <strong title={name}><bdi>{name}</bdi></strong>
      <span className="home-status">{status}</span>
    </Link>
    <div className="home-tools">
      {folders.length > 0 && <label className="home-move" title="Move to a folder"><Icon name="folder" /><span className="sr">Folder for {name}</span>
        <select value={folders.some((f) => f.id === folder) ? folder : ""} onChange={(e) => onMove(e.target.value)}><option value="">Not in a folder</option>{folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select>
      </label>}
      <Button look="quiet" icon="remove" aria-label={`Delete ${name}`} onClick={onDelete} />
    </div>
  </div>;
}

/** A creature standing on the blocks that show how much of its topic is covered. The words beside it say the same. */
export const OnItsProgress = ({ name, covered, total, size }: { name: string; covered: number; total: number; size: number }) => <><Creature name={name} fill={total ? covered / total : 0} size={size} /><span className="home-blocks" aria-hidden="true"><Blocks value={covered} max={total} label="" /></span></>;
