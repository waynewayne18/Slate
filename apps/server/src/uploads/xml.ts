/** Just enough XML for the files inside Word and PowerPoint documents. Names lose their prefix, because not every program writes the usual ones. */
export interface Element {
  name: string;
  /** As written. `attribute` reads one of them. */
  attributes: string;
  children: (Element | string)[];
}

/** A comment or instruction, a CDATA block, a tag, or text. */
const TOKEN = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[([\s\S]*?)\]\]>|<(\/?)(?:[\w.-]+:)?([\w.-]+)((?:"[^"]*"|'[^']*'|[^'">])*?)(\/?)>|([^<]+)/gy;

export function parseXml(xml: string): Element {
  const root: Element = { name: "", attributes: "", children: [] }, open = [root];
  let read = 0;
  for (const [token, cdata, closing, name, attributes = "", single, text] of xml.matchAll(TOKEN)) {
    read += token.length;
    if (cdata !== undefined || text) open.at(-1)!.children.push(cdata ?? decode(text!));
    else if (closing) { if (open.length > 1) open.pop(); }
    else if (name) {
      const element: Element = { name, attributes, children: [] };
      open.at(-1)!.children.push(element);
      if (!single) open.push(element);
    }
  }
  // The pattern stops at the first thing that isn't XML.
  if (read !== xml.length) throw new Error("This isn't XML.");
  return root;
}

export const childrenOf = (element: Element | undefined): Element[] => (element?.children ?? []).filter((child) => typeof child !== "string");
/** Follows a path of names down from an element. */
export const child = (element: Element | undefined, ...path: string[]): Element | undefined => path.reduce<Element | undefined>((at, name) => childrenOf(at).find((c) => c.name === name), element);
/** Every element of that name, however deep. */
export const all = (element: Element | undefined, name: string): Element[] => childrenOf(element).flatMap((c) => [...(c.name === name ? [c] : []), ...all(c, name)]);

export const attributesOf = (element: Element | undefined): { name: string; value: string }[] =>
  [...(element?.attributes ?? "").matchAll(/(?:[\w.-]+:)?([\w.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map(([, name, double, single]) => ({ name: name!, value: decode(double ?? single ?? "") }));
export const attribute = (element: Element | undefined, name: string): string | undefined => attributesOf(element).find((a) => a.name === name)?.value;

const named: Record<string, string> = { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" };
const decode = (text: string) => text.replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (whole, decimal?: string, hex?: string, name?: string) => {
  if (name) return named[name] ?? whole;
  const code = decimal ? Number(decimal) : parseInt(hex!, 16);
  return code <= 0x10ffff ? String.fromCodePoint(code) : "";
});
