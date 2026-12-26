import { Page } from "../../ui/index.tsx";
import type { TabProps } from "../tabs.ts";
import { AddMaterial } from "./add-material.tsx";
import { draftFor } from "./draft.ts";
import { Gaps } from "./gaps.tsx";
import { Made } from "./made.tsx";
import { Manage } from "./manage.tsx";
import { Sources } from "./sources.tsx";
import { useIncoming } from "./use-incoming.ts";
import "./material.css";

/** What a topic is made from, what has been made of it, and the topic itself: its name, and deleting it. */
export function MaterialTab({ topic, reload }: TabProps) {
  const draft = draftFor(topic.id), dragging = useIncoming(draft);
  return <Page title="Material"><div className="material">
    <div className="adder-frame"><AddMaterial draft={draft} title="Add more" action="Add to this topic" dragging={dragging} onAdded={reload} onStopped={reload} /></div>
    <Sources topic={topic} reload={reload} />
    {topic.sources.length > 0 && <Made topic={topic} reload={reload} />}
    <Gaps topic={topic} reload={reload} />
    <Manage topic={topic} reload={reload} />
  </div></Page>;
}
