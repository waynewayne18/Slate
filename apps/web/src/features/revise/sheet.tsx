import { memo } from "react";
import type { NoteBlock, NoteSection } from "@slate/shared";
import { Inline, Prose } from "../../ui/index.tsx";
import { OutsideLink } from "../../ui/outside-link.tsx";
import type { ReviseSection } from "./sections.ts";

/** One section on a sheet of its own, set like a page of a printed document. The first sheet also carries the title. */
export const Sheet = memo(function Sheet({ document, section: { number, title, concepts, notes }, of }: { document: string; section: ReviseSection; of: number }) {
  return <article className={notes ? "revise-sheet panel" : "revise-sheet panel waiting"} tabIndex={-1} aria-labelledby={`sheet-${number}`}>
    {number === 1 && <header className="revise-title"><h2>{document}</h2><p className="soft">Revision notes in {of} {of === 1 ? "section" : "sections"}</p></header>}
    <h3 id={`sheet-${number}`} className="revise-heading"><span>{number}</span>{title}</h3>
    {notes ? <>
      {concepts.length > 0 && <p className="revise-concepts soft">{concepts.join(", ")}</p>}
      <div className="revise-body">{notes.blocks.map((block, i) => <Block key={i} block={block} />)}</div>
      {notes.related.length > 0 && <section className="revise-related"><h4>Related, outside your material</h4>{notes.related.map((item, i) => <div key={i}><Prose text={item.text} /><Reference of={item} /></div>)}</section>}
      <footer className="revise-foot soft small"><span>{document}</span><span>{number} of {of}</span></footer>
    </> : <p className="soft">This section isn't written yet.</p>}
  </article>;
});

function Block({ block }: { block: NoteBlock }) {
  if (block.kind === "bullets") return <ul className="revise-bullets">{block.items.map((item, i) => <li key={i} dir="auto"><Inline text={item} /></li>)}</ul>;
  if (block.kind === "code") return <pre><code>{block.text}</code></pre>;
  if (block.kind === "example") return <div className="revise-box example"><strong>Example</strong><Prose text={block.text} /></div>;
  if (block.kind === "added") return <div className="revise-box added"><strong>Added, not in your material</strong><Prose text={block.text} /><Reference of={block} /></div>;
  return <Prose text={block.text} />;
}

function Reference({ of: { sourceTitle, sourceUrl } }: { of: Pick<NoteSection["related"][number], "sourceTitle" | "sourceUrl"> }) {
  return <p className="small soft">{sourceUrl ? <>Source: <OutsideLink href={sourceUrl}>{sourceTitle || sourceUrl}</OutsideLink></> : "Written by your AI, without a source."}</p>;
}
