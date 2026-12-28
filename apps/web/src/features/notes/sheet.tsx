import { memo } from "react";
import type { NoteBlock, NoteSection } from "@snow/shared";
import { Icon, Inline, Prose } from "../../ui/index.tsx";
import { FigureView } from "../../ui/question/figure.tsx";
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
      {concepts.length > 0 && !notes.blocks.some((block) => block.kind === "heading") && <p className="notes-concepts soft">{concepts.join(", ")}</p>}
      <div className="notes-body">{notes.blocks.map((block, i) => <Block key={i} block={block} />)}</div>
      {notes.related.length > 0 && <details className="notes-related"><summary><Icon name="right" />Related, outside your material</summary>{notes.related.map((item, i) => <div key={i}><Prose text={item.text} /><Reference of={item} /></div>)}</details>}
      <Rate what="notes" id={notes.categoryId} text={title} inList={number > 1} />
      <footer className="notes-foot soft small"><span>{document}</span><span>{number} of {of}</span></footer>
    </> : <p className="soft">This section isn't written yet.</p>}
  </article>;
});

function Block({ block }: { block: NoteBlock }) {
  if (block.kind === "heading") return <h4 className="notes-concept" data-concept={block.conceptId} dir="auto">{block.text}</h4>;
  if (block.kind === "key") return <div className="notes-key"><Prose text={block.text} /></div>;
  if (block.kind === "steps") return <ol className="notes-steps">{block.items.map((item, i) => <li key={i} dir="auto"><Inline text={item} /></li>)}</ol>;
  if (block.kind === "table") return <Table rows={block.rows} />;
  if (block.kind === "figure") return <FigureView figure={{ ...block, kind: "svg" }} />;
  if (block.kind === "mistake") return <div className="notes-box mistake"><strong>Common mistake</strong><Prose text={block.text} /></div>;
  if (block.kind === "bullets") return <ul className="notes-bullets">{block.items.map((item, i) => <li key={i} dir="auto"><Inline text={item} /></li>)}</ul>;
  if (block.kind === "code") return <pre><code>{block.text}</code></pre>;
  if (block.kind === "example") return <div className="notes-box example"><strong>Example</strong><Prose text={block.text} /></div>;
  if (block.kind === "added") return <div className="notes-box added"><strong>Added, not in your material</strong><Prose text={block.text} /><Reference of={block} /></div>;
  return <Prose text={block.text} />;
}

/** It scrolls by itself where it is wider than the page. */
function Table({ rows: [head = [], ...rows] }: { rows: string[][] }) {
  return <div className="notes-table" tabIndex={0} role="region" aria-label={head.join(", ")}><table>
    <thead><tr>{head.map((cell, i) => <th key={i} scope="col" dir="auto"><Inline text={cell} /></th>)}</tr></thead>
    <tbody>{rows.map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j} dir="auto"><Inline text={cell} /></td>)}</tr>)}</tbody>
  </table></div>;
}

function Reference({ of: { sourceTitle, sourceUrl } }: { of: Pick<NoteSection["related"][number], "sourceTitle" | "sourceUrl"> }) {
  return <p className="small soft">{sourceUrl ? <>Source: <OutsideLink href={sourceUrl}>{sourceTitle || sourceUrl}</OutsideLink></> : "Written by your AI, without a source."}</p>;
}
