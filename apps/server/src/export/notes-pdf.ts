import type { NoteBlock, NoteSection } from "@slate/shared";
import type { MakePdf } from "@slate/core";
import { Paper, type TextStyle } from "./paper.ts";

type Reference = Pick<NoteSection["related"][number], "sourceTitle" | "sourceUrl">;
/** Room for a heading's first lines, so that it isn't left alone at the foot of a page. */
const WITH_NEXT = 40;

/** Revision notes for paper, with the same parts and words as on screen. */
export const makePdf: MakePdf = async (title, notes) => {
  const paper = new Paper(title);
  paper.text(title, { face: "bold", size: 26, after: 4 });
  paper.text(notes.length ? `Revision notes in ${notes.length} ${notes.length === 1 ? "section" : "sections"}` : "There are no notes in this topic yet.", { soft: true, after: 24 });
  notes.forEach((section, i) => {
    if (i) paper.space(20);
    paper.text(`${i + 1}\u00a0\u00a0\u00a0${section.title}`, { face: "bold", size: 17, after: 10, keep: WITH_NEXT });
    paper.bookmark(section.title);
    section.blocks.forEach((block) => addBlock(paper, block));
    if (!section.related.length) return;
    paper.space(6);
    paper.rule();
    paper.text("Related, outside your material", { face: "bold", size: 12.5, after: 8, keep: WITH_NEXT });
    for (const item of section.related) { prose(paper, item.text, { after: 2 }); reference(paper, item); }
  });
  return paper.finish();
};

function addBlock(paper: Paper, block: NoteBlock): void {
  if (block.kind === "bullets") paper.bullets(block.items);
  else if (block.kind === "code") paper.code(block.text);
  else if (block.kind === "paragraph") prose(paper, block.text);
  else {
    paper.text(block.kind === "example" ? "Example" : "Added, not in your material", { face: "bold", after: 2, keep: WITH_NEXT });
    prose(paper, block.text, block.kind === "added" ? { after: 2 } : {});
    if (block.kind === "added") reference(paper, block);
  }
}

/** Paragraphs, with longer code between ``` fences. */
function prose(paper: Paper, text: string, style: TextStyle = {}): void {
  text.split(/```[^\n`]*\n([\s\S]*?)```/).forEach((part, i) => { if (i % 2) paper.code(part); else if (part.trim()) paper.text(part, style); });
}

function reference(paper: Paper, { sourceTitle, sourceUrl }: Reference): void {
  const site = sourceUrl && URL.parse(sourceUrl);
  if (!site || !/^https?:$/.test(site.protocol)) return paper.text("Written by your AI, without a source.", { soft: true, size: 9, after: 10 });
  // The site's name is for whoever has the notes on paper, where the link can't be followed.
  paper.text(`Source: ${sourceTitle && sourceTitle !== sourceUrl ? `${sourceTitle}, ` : ""}${site.hostname.replace(/^www\./, "")}`, { size: 9, after: 10, link: site.href });
}
