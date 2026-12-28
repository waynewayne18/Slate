// Parts that build on this one need its types too.
// oxlint-disable-next-line typescript/triple-slash-reference
/// <reference path="./svg-to-pdfkit.d.ts" />
import PDFDocument from "pdfkit";
import SVGtoPDF from "svg-to-pdfkit";
import { readsFromRight, toPaperOrder } from "./direction.ts";
import { addRun, boldFont, MISSING, plainFont, toRuns, type Face, type Run } from "./letters.ts";

const INK = "#000000", SOFT = "#5c5c5c", LINE = "#b8b8b8", LINK = "#1558d6";
const MARGIN = 64, TOP = 64, FOOT = 72;
const TEXT = 10.5, LEADING = 1.5;
const CODE = 9, CODE_SMALLEST = 7, CODE_PADDING = 10;
const DOT = 3.2;
const CELL_GAP = 12;
/** Room for the row below the names of the columns. */
const WITH_FIRST_ROW = 30;
/** Every letter of the code font is this wide, as a share of its size. */
const CODE_WIDTH = 0.602;

export interface TextStyle { face?: Face; size?: number; soft?: boolean; indent?: number; /** Space below. */ after?: number; link?: string; /** How much room there must be for what follows, so a heading never ends a page. */ keep?: number }
interface Word { runs: Run[]; space?: Run }

/** An A4 page after another, black on white. It lays the lines out itself, because one line can need several fonts. */
export class Paper {
  private readonly doc: InstanceType<typeof PDFDocument>;
  private readonly pieces: Buffer[] = [];
  private readonly finished: Promise<void>;
  private readonly widths = new Map<string, number>();
  private readonly right: number;
  private readonly bottom: number;
  private y = TOP;
  private incomplete = false;

  constructor(private readonly title: string) {
    // Naming a font here keeps pdfkit from looking for its own ones, which aren't there once Snow Study is bundled as an app.
    this.doc = new PDFDocument({ size: "A4", margin: 0, bufferPages: true, font: plainFont, displayTitle: true, info: { Title: title, Creator: "Snow Study" } });
    this.finished = new Promise((resolve, reject) => { this.doc.on("data", (piece: Buffer) => this.pieces.push(piece)).on("end", resolve).on("error", reject); });
    this.right = this.doc.page.width - MARGIN;
    this.bottom = this.doc.page.height - FOOT;
  }

  text(text: string, { face = "text", size = TEXT, soft = false, indent = 0, after = 8, link, keep = 0 }: TextStyle = {}): void {
    const room = this.right - MARGIN - indent, height = size * (size > TEXT ? 1.25 : LEADING), color = link ? LINK : soft ? SOFT : INK;
    const lines = text.trim().split("\n").flatMap((part) => this.toLines(part, face, size, room).map((runs) => ({ runs, fromRight: readsFromRight(part) })));
    lines.forEach(({ runs, fromRight }, i) => {
      const rest = lines.length - i;
      // The first two lines stay together, and so do the last two.
      this.need(height * (i === 0 || rest === 2 ? Math.min(2, rest) : 1) + (rest === 1 ? keep : 0));
      this.draw(toPaperOrder(runs, fromRight), fromRight ? this.right - indent - this.width(runs, size) : MARGIN + indent, height, size, color, link);
    });
    this.y += after;
  }

  bullets(items: readonly string[]): void {
    for (const item of items.filter((i) => i.trim())) {
      this.need(TEXT * LEADING * 2);
      this.doc.rect(readsFromRight(item) ? this.right - 4 - DOT : MARGIN + 4, this.y + TEXT * 0.62, DOT, DOT).fill(INK);
      this.text(item, { indent: 16, after: 4 });
    }
    this.y += 6;
  }

  /** Each step has its number in front. */
  steps(items: readonly string[]): void {
    items.forEach((item, i) => {
      this.need(TEXT * LEADING * 2);
      const number = toRuns(`${i + 1}.`, "bold"), { y } = this;
      this.draw(number, readsFromRight(item) ? this.right - this.width(number, TEXT) : MARGIN, TEXT * LEADING, TEXT, INK);
      this.y = y;
      this.text(item, { indent: 20, after: 4 });
    });
    this.y += 6;
  }

  /** The first row is set in bold. A column gets more room the more there is in it, and a row stays on one page. */
  table(rows: readonly (readonly string[])[]): void {
    const count = rows[0]?.length ?? 0, room = this.right - MARGIN - CELL_GAP * (count - 1), size = TEXT - 1, height = size * 1.4;
    const longest = Array.from({ length: count }, (_, i) => Math.min(60, Math.max(8, ...rows.map((row) => row[i]!.length)))), all = longest.reduce((sum, n) => sum + n, 0);
    rows.forEach((row, at) => {
      const cells = row.map((cell, i) => this.toLines(cell.trim(), at ? "text" : "bold", size, room * longest[i]! / all));
      const tall = height * Math.max(...cells.map((lines) => lines.length)) + 10;
      this.need(at ? tall : tall + WITH_FIRST_ROW);
      const top = this.y;
      let left = MARGIN;
      cells.forEach((lines, i) => {
        this.y = top + 5;
        const width = room * longest[i]! / all, fromRight = readsFromRight(row[i]!);
        for (const runs of lines) this.draw(toPaperOrder(runs, fromRight), fromRight ? left + width - this.width(runs, size) : left, height, size, INK);
        left += width + CELL_GAP;
      });
      this.y = top + tall;
      this.doc.moveTo(MARGIN, this.y).lineTo(this.right, this.y).lineWidth(at ? 0.4 : 1).stroke(LINE);
    });
    this.y += 12;
  }

  /** Returns whether it could be drawn. The drawing comes from an AI, so nothing in it may open a file or another page. */
  drawing(svg: string): boolean {
    const [, wide, high] = (/viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(svg) ?? []).map(Number);
    if (!wide || !high) return false;
    const scale = Math.min(0.75, (this.right - MARGIN) / wide, (this.bottom - TOP) / 2 / high), width = wide * scale, height = high * scale;
    this.need(height);
    this.doc.save();
    try {
      SVGtoPDF(this.doc, svg, MARGIN, this.y, { width, height, fontCallback: (_family, bold) => (bold ? boldFont : plainFont), imageCallback: () => "", documentCallback: () => [], warningCallback: () => undefined });
    } catch { return false; } finally { this.doc.restore(); }
    this.y += height + 10;
    return true;
  }

  /** Keeps every space. Lines that don't fit are first set smaller, and then carried over with an arrow. Only code longer than half a page is split between two. */
  code(text: string): void {
    const rows = text.replace(/^\n+|\s+$/g, "").split("\n").map(untab), room = this.right - MARGIN - CODE_PADDING * 2;
    const size = Math.max(CODE_SMALLEST, Math.min(CODE, room / (CODE_WIDTH * Math.max(1, ...rows.map((row) => row.length)))));
    const letters = Math.floor(room / (CODE_WIDTH * size)), height = size * 1.45;
    const lines = rows.flatMap((row) => cut(row, letters)), whole = height * lines.length + CODE_PADDING * 2;
    if (whole <= (this.bottom - TOP) / 2) this.need(whole);
    while (lines.length) {
      this.need(height * Math.min(3, lines.length) + CODE_PADDING * 2);
      const here = lines.splice(0, Math.floor((this.bottom - this.y - CODE_PADDING * 2) / height)), top = this.y;
      this.y += CODE_PADDING;
      for (const line of here) this.draw(toPaperOrder(toRuns(line, "code"), false), MARGIN + CODE_PADDING, height, size, INK);
      this.y += CODE_PADDING;
      this.doc.rect(MARGIN, top, this.right - MARGIN, this.y - top).lineWidth(0.6).stroke(LINE);
      this.y += lines.length ? 0 : 12;
    }
  }

  rule(): void {
    this.need(60);
    this.doc.moveTo(MARGIN, this.y).lineTo(this.right, this.y).lineWidth(0.6).stroke(LINE);
    this.y += 12;
  }

  space(height: number): void { this.y += height; }

  /** Lets a reader's contents list jump here. */
  bookmark(name: string): void { this.doc.outline.addItem(name); }

  async finish(): Promise<Uint8Array> {
    if (this.incomplete) this.text(`Some characters couldn't be printed and are shown as ${MISSING}. They are all there in Snow Study.`, { soft: true });
    const { count } = this.doc.bufferedPageRange();
    for (let i = 0; i < count; i++) {
      this.doc.switchToPage(i);
      this.y = this.bottom + 24;
      const [title = []] = this.toLines(this.title, "text", 8.5, this.right - MARGIN - 80), number = toRuns(`${i + 1} of ${count}`, "text"), y = this.y;
      this.draw(toPaperOrder(title, readsFromRight(this.title)), MARGIN, 0, 8.5, SOFT);
      this.y = y;
      this.draw(number, this.right - this.width(number, 8.5), 0, 8.5, SOFT);
    }
    this.doc.end();
    await this.finished;
    return Buffer.concat(this.pieces);
  }

  private need(height: number): void {
    if (this.y + height <= this.bottom || this.y === TOP) return;
    this.doc.addPage();
    this.y = TOP;
  }

  private draw(runs: Run[], left: number, height: number, size: number, color: string, link?: string): void {
    const baseline = this.y + (height + size * 0.7) / 2;
    let x = left;
    for (const run of runs) {
      if (run.text.includes(MISSING)) this.incomplete = true;
      this.doc.font(run.font).fontSize(size).fillColor(color).text(run.text, x, baseline, { lineBreak: false, baseline: "alphabetic" });
      x += this.width([run], size);
    }
    if (link) {
      this.doc.moveTo(left, baseline + 2).lineTo(x, baseline + 2).lineWidth(0.5).stroke(color);
      this.doc.link(left, this.y, x - left, height, link);
    }
    this.y += height;
  }

  /** Fills each line with as many words as fit. */
  private toLines(text: string, face: Face, size: number, room: number): Run[][] {
    const lines: Run[][] = [[]];
    for (const { runs, space } of toWords(text, face)) {
      const line = lines.at(-1)!, joined = [...(line.length && space ? [space] : []), ...runs];
      if (this.width([...line, ...joined], size) <= room) joined.forEach((run) => addRun(line, run));
      else for (const part of this.width(runs, size) > room ? this.breakUp(runs, size, room) : [runs]) {
        if (lines.at(-1)!.length) lines.push([]);
        part.forEach((run) => addRun(lines.at(-1)!, run));
      }
    }
    return lines;
  }

  /** For one word longer than a whole line, such as a web address. */
  private breakUp(runs: Run[], size: number, room: number): Run[][] {
    const parts: Run[][] = [[]];
    for (const { text, font } of runs) for (const letter of text) {
      if (this.width([...parts.at(-1)!, { text: letter, font }], size) > room) parts.push([]);
      addRun(parts.at(-1)!, { text: letter, font });
    }
    return parts;
  }

  private width(runs: readonly Run[], size: number): number {
    return size * runs.reduce((sum, { text, font }) => {
      const key = `${font}\n${text}`;
      if (!this.widths.has(key)) this.widths.set(key, this.doc.font(font).fontSize(1).widthOfString(text));
      return sum + this.widths.get(key)!;
    }, 0);
  }
}

/** Short code stands between `backticks`, as it does on screen. */
function toWords(text: string, face: Face): Word[] {
  const words: Word[] = [{ runs: [] }];
  text.split(/`([^`]+)`/).forEach((part, i) => {
    const partFace = i % 2 ? "code" : face;
    for (const piece of part.split(/([^\S\u00a0\u202f]+)/)) {
      if (/^[^\S\u00a0\u202f]/.test(piece)) words.push({ runs: [], space: toRuns(" ", partFace)[0]! });
      else toRuns(piece, partFace).forEach((run) => addRun(words.at(-1)!.runs, run));
    }
  });
  return words.filter((word) => word.runs.length);
}

const untab = (row: string) => { let out = ""; for (const letter of row) out += letter === "\t" ? " ".repeat(4 - (out.length % 4)) : letter; return out; };
const cut = (row: string, most: number): string[] => {
  const parts = [row.slice(0, most)];
  for (let at = most; at < row.length; at += most - 2) parts.push(`↪ ${row.slice(at, at + most - 2)}`);
  return parts;
};
