import { strToU8, zipSync } from "fflate";
import PDFDocument from "pdfkit";
import type { TextRequest } from "@slate/core";
import { describe, expect, it } from "vitest";
import { FakeAi } from "../../../packages/core/test/fake-ai.ts";
import { readUpload } from "../src/uploads/index.ts";

const ai = new FakeAi();
const open = (name: string, data: Uint8Array) => readUpload({ name, type: "", data }, async () => ai);
const read = async (name: string, data: Uint8Array) => (await open(name, data)).text;
const bytes = (...values: (number | string)[]) => Buffer.concat(values.map((v) => (typeof v === "string" ? Buffer.from(v, "latin1") : Buffer.from([v]))));
const refused = (message: RegExp) => ({ kind: "invalid", message: expect.stringMatching(message) as string });

/** An Office file from its parts, and from which part uses which. */
function office(parts: Record<string, string>, links: Record<string, [id: string, type: string, target: string][]>) {
  const files = Object.entries(parts).map(([path, xml]) => [path, strToU8(`<?xml version="1.0" encoding="UTF-8"?>\n${xml}`)]);
  const relations = Object.entries(links).map(([path, list]) => [path.replace(/([^/]*)$/, "_rels/$1.rels"), strToU8(`<Relationships>${list.map(([id, type, target]) => `<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${type}" Target="${target}"/>`).join("")}</Relationships>`)]);
  return zipSync(Object.fromEntries([...files, ...relations]) as Record<string, Uint8Array>);
}
const word = (body: string) => office(
  {
    "word/document.xml": `<w:document><w:body>${body}</w:body></w:document>`,
    "word/styles.xml": '<w:styles><w:style w:styleId="berschrift1"><w:name w:val="heading 1"/></w:style></w:styles>',
    "word/footnotes.xml": "<w:footnotes><w:footnote><w:p><w:r><w:t>A footnote</w:t></w:r></w:p></w:footnote></w:footnotes>",
  },
  { "": [["r1", "officeDocument", "word/document.xml"]], "word/document.xml": [["r1", "styles", "styles.xml"], ["r2", "footnotes", "/word/footnotes.xml"]] },
);
const paragraph = (text: string, settings = "") => `<w:p><w:pPr>${settings}</w:pPr><w:r><w:rPr><w:b/></w:rPr><w:t xml:space="preserve">${text}</w:t></w:r></w:p>`;

const pdf = (write: (doc: InstanceType<typeof PDFDocument>) => void, options = {}) => new Promise<Uint8Array>((resolve) => {
  const doc = new PDFDocument(options), pieces: Buffer[] = [];
  doc.on("data", (piece: Buffer) => pieces.push(piece)).on("end", () => resolve(Buffer.concat(pieces)));
  write(doc);
  doc.end();
});

it("says what a file is by what is in it, and never that it is a web page", async () => {
  const slides = await pdf((doc) => doc.text("Ports"));
  const kinds = await Promise.all([
    open("a.txt", slides), open("b.pdf", bytes(0x89, "PNG", 1)), open("c.html", bytes("<script>1</script>")), open("d.docx", word(paragraph("Ports"))),
  ]);
  expect(kinds.map(({ type }) => type)).toEqual(["application/pdf", "image/png", "text/plain", "application/octet-stream"]);
});

describe("Word", () => {
  it("keeps headings in any language, lists, tables, footnotes and equations, and leaves out what was deleted", async () => {
    const cell = (text: string) => `<w:tc>${paragraph(text)}</w:tc>`;
    const list = (level: number) => `<w:numPr><w:ilvl w:val="${level}"/><w:numId w:val="1"/></w:numPr>`;
    const text = await read("notes.docx", word([
      paragraph("Größen", '<w:pStyle w:val="berschrift1"/>'), paragraph("a &lt; b &amp;&#8704;x"),
      paragraph("One", list(0)), paragraph("Two", list(1)),
      `<w:tbl><w:tr>${cell("p")}${cell("q")}</w:tr><w:tr>${cell("T")}${cell("F")}</w:tr></w:tbl>`,
      "<w:p><w:del><w:r><w:delText>gone</w:delText></w:r></w:del><w:ins><w:r><w:t>kept</w:t></w:r></w:ins></w:p>",
      "<w:p><m:oMath><m:f><m:num><m:r><m:t>a+b</m:t></m:r></m:num><m:den><m:r><m:t>2</m:t></m:r></m:den></m:f></m:oMath></w:p>",
    ].join("")));
    expect(text).toBe("# Größen\na < b &∀x\n- One\n  - Two\np | q\nT | F\nkept\n(a+b)/2\n\nA footnote");
  });
  it("stops at a small file that would unpack into an enormous one", async () => {
    const bomb = zipSync({ "word/document.xml": new Uint8Array(101 * 1024 ** 2) }, { level: 1 });
    expect(bomb.length).toBeLessThan(1024 ** 2);
    await expect(read("bomb.docx", bomb)).rejects.toMatchObject(refused(/too much in this file/));
  });
  it("says so when the file is damaged or locked", async () => {
    await expect(read("notes.docx", word("x").slice(0, 200))).rejects.toMatchObject(refused(/may be damaged/));
    await expect(read("notes.docx", bytes("\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1"))).rejects.toMatchObject(refused(/locked with a password/));
  });
});

it("reads slides in the order they are shown, with the speaker notes", async () => {
  const shape = (text: string, type = "") => `<p:sp><p:nvSpPr><p:nvPr><p:ph type="${type}"/></p:nvPr></p:nvSpPr><p:txBody>${text.split("/").map((line, i) => `<a:p><a:pPr lvl="${i}"/><a:r><a:t>${line}</a:t></a:r></a:p>`).join("")}</p:txBody></p:sp>`;
  const slides = office({
    "ppt/presentation.xml": '<p:presentation><p:sldIdLst><p:sldId id="256" r:id="r2"/><p:sldId id="257" r:id="r3"/><p:sldId id="258" r:id="r1"/></p:sldIdLst></p:presentation>',
    "ppt/slides/slide1.xml": `<p:sld>${shape("Made first", "title")}${shape("3", "sldNum")}</p:sld>`,
    "ppt/slides/slide2.xml": `<p:sld>${shape("Shown first", "title")}${shape("Point/Detail")}</p:sld>`,
    "ppt/slides/slide3.xml": "<p:sld/>",
    "ppt/notesSlides/notesSlide1.xml": `<p:notes>${shape("Say this", "body")}${shape("1", "sldNum")}</p:notes>`,
  }, {
    "": [["r1", "officeDocument", "ppt/presentation.xml"]],
    "ppt/presentation.xml": [["r1", "slide", "slides/slide1.xml"], ["r2", "slide", "slides/slide2.xml"], ["r3", "slide", "slides/slide3.xml"]],
    "ppt/slides/slide2.xml": [["r1", "notesSlide", "../notesSlides/notesSlide1.xml"]],
  });
  expect(await read("lecture.pptx", slides)).toBe("Slide 1\nShown first\nPoint\n  Detail\nSpeaker notes: Say this\n\nSlide 3\nMade first");
});

describe("PDF", () => {
  it("reads every page", async () => {
    expect(await read("a", await pdf((doc) => { doc.text("First page").text("Second line").addPage().text("Last page"); }))).toBe("Page 1\nFirst page\nSecond line\n\nPage 2\nLast page");
  });
  it("explains a scan, a password and a damaged file", async () => {
    await expect(read("scan.pdf", await pdf((doc) => { doc.rect(10, 10, 50, 50).fill(); }))).rejects.toMatchObject(refused(/If it is a scan, add its pages as pictures/));
    await expect(read("locked.pdf", await pdf((doc) => { doc.text("Secret"); }, { userPassword: "x" }))).rejects.toMatchObject(refused(/locked with a password/));
    await expect(read("broken.pdf", bytes("%PDF-1.7\nnothing else"))).rejects.toMatchObject(refused(/may be damaged/));
  });
});

describe("plain text", () => {
  it("is read however it was saved", async () => {
    expect(await read("a.txt", Buffer.from("\uFEFFcafé ∀x\r\nnext"))).toBe("café ∀x\nnext");
    expect(await read("a.txt", Buffer.from("\uFEFFcafé ∀x", "utf16le"))).toBe("café ∀x");
    expect(await read("a.txt", bytes("caf\xe9 \x93quoted\x94"))).toBe("café “quoted”");
    expect(await read("Main.java", Buffer.from("class Main {\n\tint x;\n}\n"))).toBe("class Main {\n\tint x;\n}");
  });
  it("takes the writing, code and results out of a notebook", async () => {
    const cells = [{ cell_type: "markdown", source: ["# Sorting\n", "Text"] }, { cell_type: "code", source: "sort([2, 1])", outputs: [{ data: { "text/plain": ["[1, 2]"], "image/png": "AAAA" } }] }];
    expect(await read("a.ipynb", Buffer.from(JSON.stringify({ cells })))).toBe("# Sorting\nText\n\n```\nsort([2, 1])\n```\nOutput:\n[1, 2]");
    expect(await read("a.ipynb", Buffer.from("not a notebook"))).toBe("not a notebook");
  });
  it("explains what it can't read", async () => {
    await expect(read("a.txt", bytes(" \n"))).rejects.toMatchObject(refused(/No text was found/));
    await expect(read("a.zip", zipSync({ "a.txt": strToU8("x") }))).rejects.toMatchObject(refused(/Unzip this file first/));
    await expect(read("a.heic", bytes(0, 0, 0, 24, "ftypheic"))).rejects.toMatchObject(refused(/HEIC/));
    for (const [name, data] of [["a.xlsx", office({ "xl/workbook.xml": "<workbook/>" }, { "": [["r1", "officeDocument", "xl/workbook.xml"]] })], ["a.odt", zipSync({ mimetype: strToU8("x") })], ["a.doc", bytes("\xd0\xcf\x11\xe0")], ["a.rtf", bytes("{\\rtf1 x}")], ["a.exe", bytes("MZ", 0, 1)]] as const) {
      await expect(read(name, data)).rejects.toMatchObject(refused(/can't read this kind of file/));
    }
  });
});

describe("pictures", () => {
  it("are written out by the AI, whatever the file is called", async () => {
    ai.chat = "A diagram of a stack";
    expect(await read("photo.txt", bytes("\x89PNG\r\n\x1a\n"))).toBe("A diagram of a stack");
    expect((ai.calls.at(-1) as TextRequest).images).toEqual([{ mediaType: "image/png", data: expect.any(Uint8Array) as Uint8Array }]);
  });
  it("aren't sent when they are too big for any AI", async () => {
    const before = ai.calls.length;
    await expect(read("photo.jpg", Buffer.concat([bytes("\xff\xd8\xff"), Buffer.alloc(7 * 1024 ** 2)]))).rejects.toMatchObject(refused(/smaller than 7 MB/));
    expect(ai.calls).toHaveLength(before);
  });
});
