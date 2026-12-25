import type { NoteSection } from "@slate/shared";
import PDFDocument from "pdfkit";

type Doc = InstanceType<typeof PDFDocument>;
const BODY = 11, INK = "#1c1a17", LINK = "#24418e";

export function notesToPdf(title: string, sections: readonly NoteSection[]): Promise<Buffer> {
  const doc = new PDFDocument({ size: "A4", margin: 56, info: { Title: title } });
  const chunks: Buffer[] = [];
  const done = new Promise<Buffer>((resolve, reject) => { doc.on("data", (c: Buffer) => chunks.push(c)).on("end", () => resolve(Buffer.concat(chunks))).on("error", reject); });
  doc.fillColor(INK).font("Helvetica-Bold").fontSize(24).text(title).moveDown();
  for (const section of sections) {
    heading(doc, section.title, 17);
    for (const block of section.blocks) {
      if (block.kind === "bullets") doc.font("Helvetica").fontSize(BODY).list(block.items, { bulletRadius: 2, lineGap: 3 }).moveDown(0.7);
      else if (block.kind === "added") labelled(doc, "Additional, not in your material", block);
      else if (block.kind === "example") labelled(doc, "Example", block);
      else doc.font("Helvetica").fontSize(BODY).text(block.text, { lineGap: 3 }).moveDown(0.7);
    }
    if (section.related.length) {
      heading(doc, "Related, outside your material", 13);
      for (const item of section.related) { doc.font("Helvetica").fontSize(BODY).text(item.text, { lineGap: 3 }); reference(doc, item); doc.moveDown(0.7); }
    }
  }
  doc.end();
  return done;
}

function heading(doc: Doc, text: string, size: number): void {
  if (doc.y > doc.page.height - 140) doc.addPage();
  doc.moveDown(0.5).font("Helvetica-Bold").fontSize(size).text(text).moveDown(0.5);
}
function labelled(doc: Doc, label: string, block: { text: string; sourceTitle?: string; sourceUrl?: string }): void {
  doc.font("Helvetica-Bold").fontSize(BODY).text(label, { indent: 0 }).font("Helvetica-Oblique").text(block.text, { lineGap: 3 });
  reference(doc, block);
  doc.moveDown(0.7);
}
function reference(doc: Doc, r: { sourceTitle?: string; sourceUrl?: string }): void {
  if (r.sourceUrl) doc.font("Helvetica").fontSize(9).fillColor(LINK).text(r.sourceTitle ?? r.sourceUrl, { link: r.sourceUrl, underline: true }).fillColor(INK);
}
