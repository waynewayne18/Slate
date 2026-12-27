import { memo } from "react";
import type { NoteBlock, NoteSection } from "@slate/shared";
import { Inline, Prose } from "../../ui/index.tsx";
import { Rate } from "../../ui/rate/index.tsx";
import { OutsideLink } from "../../ui/outside-link.tsx";
import type { WrittenSection } from "./sections.ts";
import "./sheet.css";

/** One section on a sheet of its own, set like a page of a printed document. The first sheet also carries the title. */
export const Sheet = memo(function Sheet({ document, section: { number, title, concepts, notes }, of }: { document: string; section: WrittenSection; of: number }) {
  return <article className={notes ? "notes-sheet panel" : "notes-sheet panel waiting"} tabIndex={-1} aria-labelledby={`sheet-${number}`}>
    {number === 1 && <header className="notes-title"><h2>{document}</h2><p className="soft">Revision notes in {of} {of === 1 ? "section" : "sections"}</p></header>}
    <h3 id={`sheet-${number}`} className="notes-heading"><span>{number}</span>{title}</h3>
    {notes ? <>
      {concepts.length > 0 && <p className="notes-concepts soft">{concepts.join(", ")}</p>}
      <div className="notes-body">{notes.blocks.map((block, i) => <Block key={i} block={block} />)}</div>
      {notes.related.length > 0 && <section className="notes-related"><h4>Related, outside your material</h4>{notes.related.map((item, i) => <div key={i}><Prose text={item.text} /><Reference of={item} /></div>)}</section>}
      <Rate what="notes" id={notes.categoryId} text={title} inList={number > 1} />
      <footer className="notes-foot soft small"><span>{document}</span><span>{number} of {of}</span></footer>
    </> : <p className="soft">This section isn't written yet.</p>}
  </article>;
});

function Block({ block }: { block: NoteBlock }) {
  if (block.kind === "bullets") return <ul className="notes-bullets">{block.items.map((item, i) => <li key={i} dir="auto"><Inline text={item} /></li>)}</ul>;
  if (block.kind === "code") return <pre><code>{block.text}</code></pre>;
  if (block.kind === "example") return <div className="notes-box example"><strong>Example</strong><Prose text={block.text} /></div>;
  if (block.kind === "added") return <div className="notes-box added"><strong>Added, not in your material</strong><Prose text={block.text} /><Reference of={block} /></div>;
  return <Prose text={block.text} />;
}

function Reference({ of: { sourceTitle, sourceUrl } }: { of: Pick<NoteSection["related"][number], "sourceTitle" | "sourceUrl"> }) {
  return <p className="small soft">{sourceUrl ? <>Source: <OutsideLink href={sourceUrl}>{sourceTitle || sourceUrl}</OutsideLink></> : "Written by your AI, without a source."}</p>;
}
