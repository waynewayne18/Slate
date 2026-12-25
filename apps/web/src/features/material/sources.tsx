import type { Source } from "@slate/shared";
import { formatCount, formatDay } from "../../app/format.ts";

export const Sources = ({ sources }: { sources: Source[] }) => <section className="stack">
  <h2>What you have added</h2>
  {sources.length ? <ul className="material-sources">{sources.map((s) => <li key={s.id}>
    <strong><bdi>{s.name}</bdi></strong><span className="soft small">{formatCount(s.characters, "character")}</span><time className="soft small" dateTime={s.addedAt}>{formatDay(s.addedAt)}</time>
  </li>)}</ul> : <p className="soft">Nothing yet. Add your notes or slides above.</p>}
</section>;
