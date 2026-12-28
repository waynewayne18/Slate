import { extractLinks, extractText, getDocumentProxy } from "unpdf";
import type { NoteBlock, NoteSection } from "@snow/shared";
import { describe, expect, it } from "vitest";
import { readsFromRight, toPaperOrder } from "../src/export/direction.ts";
import { makePdf } from "../src/export/notes-pdf.ts";

const section = (blocks: NoteBlock[], related: NoteSection["related"] = []): NoteSection => ({ categoryId: "c", title: "Logic", conceptIds: ["x"], blocks, related });
const read = async (notes: NoteSection[], title = "My topic") => {
  const pdf = await getDocumentProxy(new Uint8Array(await makePdf(title, notes)));
  const { items } = await (await pdf.getPage(1)).getTextContent();
  /** Where each word of the first page starts, in points from the left. */
  const places = new Map(items.flatMap((item) => ("str" in item && item.str.trim() ? [[item.str, item.transform[4] as number]] : [])));
  return { pages: (await extractText(pdf)).text, links: (await extractLinks(pdf)).links.flat(), places };
};
const paragraph = (text: string): NoteBlock => ({ kind: "paragraph", text });

describe("notes on paper", () => {
  it("has every part, with maths, Greek, accents and links that work", async () => {
    const { pages, links } = await read([section([
      paragraph("∀x ∃y ≤ → ∈ λΣα, café, Łódź and `short code`."), { kind: "bullets", items: ["First", "Second"] }, { kind: "example", text: "Such as this" },
      { kind: "added", text: "More", sourceTitle: "RFC 9000", sourceUrl: "https://www.rfc-editor.org/rfc/rfc9000" }, { kind: "added", text: "By itself" },
    ], [{ text: "Nearby", sourceTitle: "Bad", sourceUrl: "javascript:alert(1)" }])]);
    for (const part of ["My topic", "Revision notes in 1 section", "Logic", "∀x ∃y ≤ → ∈ λΣα, café, Łódź and short code.", "First", "Second", "Example", "Such as this", "Added, not in your material", "Source: RFC 9000, rfc-editor.org", "Related, outside your material", "Nearby", "1 of 1"]) expect(pages[0]).toContain(part);
    expect(pages[0]!.split("Written by your AI, without a source.")).toHaveLength(3);
    expect(links).toEqual(["https://www.rfc-editor.org/rfc/rfc9000"]);
  });
  it("has the headings, steps, tables and drawings", async () => {
    const svg = '<svg viewBox="0 0 200 100"><image href="/etc/passwd" width="9" height="9"/><text x="10" y="50">Drawn label</text></svg>';
    const { pages } = await read([section([
      { kind: "heading", text: "Trees" }, { kind: "key", text: "A tree has no loops." }, { kind: "steps", items: ["Begin at the root", "Go left"] }, { kind: "mistake", text: "Not every graph is one." },
      { kind: "table", rows: [["Kind", "Children"], ["Binary", "Two at most"]] }, { kind: "figure", svg, alt: "unused" }, { kind: "figure", svg: "<svg></svg>", alt: "Only described" },
    ])]);
    for (const part of ["Trees", "A tree has no loops.", "1.", "Begin at the root", "2.", "Common mistake", "Kind", "Two at most", "Drawn label", "Figure: Only described"]) expect(pages[0]).toContain(part);
    expect(pages[0]).not.toContain("unused");
  });
  it("keeps the shape of code, and carries over lines that are wider than the page", async () => {
    const long = "x".repeat(150);
    const { pages, places } = await read([section([{ kind: "code", text: `if a:\n\tb  =  1\n${long}` }, paragraph("Before\n```\nfenced\n```")])]);
    const letter = (places.get("=")! - places.get("b")!) / 3;
    expect((places.get("b")! - places.get("if")!) / letter).toBeCloseTo(4);
    expect(pages[0]!.replace(/\n↪ /g, "")).toContain(long);
    expect(pages[0]).toContain("Before\nfenced\n");
  });
  it("turns pages in the middle of anything long, and never leaves a heading at the foot of one", async () => {
    const lines = Array.from({ length: 200 }, (_, i) => `line ${i}`).join("\n");
    const { pages } = await read(Array.from({ length: 12 }, (_, i) => ({ ...section([paragraph("Words. ".repeat(40 * (i + 1))), ...(i === 5 ? [{ kind: "code" as const, text: lines }] : [])]), title: `Heading ${i}` })));
    expect(pages.length).toBeGreaterThan(5);
    pages.forEach((page, i) => {
      expect(page).toContain(`${i + 1} of ${pages.length}`);
      expect(page.replace(/My topic\s*\d+ of \d+\s*$/, "").trim()).not.toMatch(/Heading \d+$/);
    });
    expect(pages.join("\n")).toMatch(/line 0\n[\s\S]*line 199/);
  });
  it("keeps short code on one page", async () => {
    const code: NoteBlock = { kind: "code", text: Array.from({ length: 9 }, (_, i) => `part ${i}`).join("\n") };
    for (let words = 0; words < 40; words++) {
      const { pages } = await read([section([paragraph("Line\n".repeat(20 + words)), code])]);
      expect(pages.filter((page) => /part \d/.test(page))).toHaveLength(1);
    }
  });
  it("shows a box for a character that it can't draw, and says so", async () => {
    const { pages } = await read([section([paragraph("传 then text")])]);
    expect(pages[0]).toContain("□ then text");
    expect(pages[0]).toContain("Some characters couldn't be printed");
  });
  it("sets Hebrew and Arabic from right to left, and what is English inside them from left to right", () => {
    const order = (text: string) => toPaperOrder([{ text, font: "f" }], readsFromRight(text)).map((run) => run.text);
    expect(order("אב גד (two words) 12.")).toEqual([".", "12", " ", "(", "two", " ", "words", ")", " ", "גד", " ", "אב"]);
    expect(order("The word אב גד here").join("")).toBe("The word גד אב here");
    expect(order("Only (English).")).toEqual(["Only (English)."]);
  });
  it("copes with no notes and with empty parts", async () => {
    expect((await read([])).pages[0]).toContain("There are no notes in this topic yet.");
    await read([section([paragraph(""), { kind: "bullets", items: ["", " "] }, { kind: "code", text: "" }, { kind: "example", text: " " }])], "");
  });
});
