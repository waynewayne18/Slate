import { posix } from "node:path";
import { unzipSync } from "fflate";
import { equation } from "./equation.ts";
import { all, attribute, attributesOf, child, childrenOf, parseXml, type Element } from "./xml.ts";

/** Far more than the text of any real document. A small file can be made to unpack into something enormous. */
const MOST = 100 * 1024 ** 2;

/** The text of a Word document, or of a PowerPoint presentation with its speaker notes. */
export function readOffice(data: Uint8Array): string {
  const pack = unpack(data), [main = ""] = pack.related("", "officeDocument").values();
  const document = childrenOf(pack.xml(main))[0];
  if (document?.name === "document") {
    const styles = [...pack.related(main, "styles").values()].flatMap((path) => all(pack.xml(path), "style"));
    // A style's id is in the language of whoever wrote the document, and its name isn't.
    const names = new Map(styles.map((style) => [attribute(style, "styleId") ?? "", attribute(child(style, "name"), "val") ?? ""]));
    const notes = ["footnotes", "endnotes"].flatMap((type) => [...pack.related(main, type).values()].map(pack.xml));
    return [document, ...notes].map((part) => write(part, names)).join("\n");
  }
  if (document?.name !== "presentation") throw new Error("other kind");
  const slides = pack.related(main, "slide");
  // The slides are numbered in the order they were made. This list has the order they are shown in.
  const order = all(document, "sldId").flatMap((item) => attributesOf(item).map(({ value }) => slides.get(value)).filter((path) => path !== undefined));
  return order.flatMap((path, i) => {
    const text = [path, ...pack.related(path, "diagramData").values()].map((part) => write(pack.xml(part)).trim()).join("\n");
    const notes = [...pack.related(path, "notesSlide").values()].flatMap((part) => all(pack.xml(part), "sp")).filter((shape) => role(shape) === "body").map((shape) => write(shape)).join("").trim();
    const parts = [text, notes && `Speaker notes: ${notes}`].filter(Boolean);
    return parts.length ? [[`Slide ${i + 1}`, ...parts].join("\n")] : [];
  }).join("\n\n");
}

function unpack(data: Uint8Array) {
  let size = 0;
  const files = unzipSync(data, { filter: ({ name, originalSize }) => {
    if (!/\.(xml|rels)$/.test(name)) return false;
    size += originalSize;
    if (size > MOST) throw new Error("too big");
    return true;
  } });
  const xml = (path: string) => parseXml(new TextDecoder().decode(files[path]).replace(/^\uFEFF/, ""));
  /** The other parts that a part uses, by the id it knows them by. */
  const related = (path: string, type: string) => new Map(all(xml(posix.join(posix.dirname(path), "_rels", `${posix.basename(path)}.rels`)), "Relationship")
    .filter((link) => attribute(link, "Type")?.endsWith(`/${type}`) && attribute(link, "TargetMode") !== "External")
    .map((link) => [attribute(link, "Id") ?? "", posix.resolve("/", posix.dirname(path), attribute(link, "Target") ?? "").slice(1)]));
  return { xml, related };
}

/** What a shape on a slide is for, such as the title or the slide number. */
const role = (shape: Element) => attribute(child(shape, "nvSpPr", "nvPr", "ph"), "type");

/** Word and PowerPoint use the same names for the things that matter here: p is a paragraph, t is text, tr and tc are a table's rows and cells. */
function write(element: Element, styles?: ReadonlyMap<string, string>): string {
  const inside = (from = element) => childrenOf(from).map((c) => write(c, styles)).join("");
  switch (element.name) {
    case "t": return element.children.map((c) => (typeof c === "string" ? c : write(c))).join("");
    case "tab": return "\t";
    case "br": case "cr": return "\n";
    case "noBreakHyphen": return "-";
    case "oMath": return equation(element);
    case "p": return `${lead(child(element, "pPr"), styles)}${inside()}\n`;
    case "tr": {
      const cells = childrenOf(element).filter((c) => c.name === "tc").map((cell) => inside(cell).replace(/^\n+|\s+$/g, ""));
      return `${cells.join(cells.some((cell) => cell.includes("\n")) ? "\n" : " | ")}\n`;
    }
    case "sp": return ["sldNum", "dt", "ftr"].includes(role(element) ?? "") ? "" : inside();
    // Settings, text that a tracked change moved away, and an older copy of what is beside it.
    case "pPr": case "rPr": case "moveFrom": case "Fallback": return "";
    default: return inside();
  }
}

/** What goes in front of a paragraph to show that it is a heading or part of a list. */
function lead(settings: Element | undefined, styles?: ReadonlyMap<string, string>): string {
  const style = styles?.get(attribute(child(settings, "pStyle"), "val") ?? "") ?? "";
  const heading = /^heading ([1-6])$/i.exec(style), listed = /^list (?:bullet|number)(?: (\d))?$/i.exec(style), list = child(settings, "numPr");
  if (heading) return `${"#".repeat(Number(heading[1]))} `;
  const level = attribute(child(list, "ilvl"), "val") ?? attribute(settings, "lvl") ?? (listed?.[1] ? Number(listed[1]) - 1 : 0);
  return "  ".repeat(Number(level)) + (list || listed ? "- " : "");
}
