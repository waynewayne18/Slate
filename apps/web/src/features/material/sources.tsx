import { useState } from "react";
import type { TopicDetail } from "@snow/shared";
import { formatCount, formatDay } from "../../app/format.ts";
import { Reader } from "./reader/index.tsx";

/** Everything that was added to the topic. Each opens inside Snow Study. */
export function Sources({ topic, reload }: { topic: TopicDetail; reload: () => void }) {
  const [open, setOpen] = useState<string>(), reading = topic.sources.find((s) => s.id === open);
  return <section className="stack">
    <h2>What you have added</h2>
    {topic.sources.length ? <ul className="material-sources">{topic.sources.map((s) => <li key={s.id}>
      <button type="button" className="material-open" onClick={() => setOpen(s.id)}><bdi>{s.name}</bdi></button>
      <span className="soft small">{formatCount(s.characters, "character")}</span><time className="soft small" dateTime={s.addedAt}>{formatDay(s.addedAt)}</time>
    </li>)}</ul> : <p className="soft">Nothing yet. Add your notes or slides above.</p>}
    {reading && <Reader key={reading.id} topic={topic.id} source={reading} onKept={reload} onClose={() => setOpen(undefined)} />}
  </section>;
}
