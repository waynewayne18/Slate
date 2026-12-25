import { attribute, child, childrenOf, type Element } from "./xml.ts";

/** Office equations as one line of text, such as (a+b)/2 or √(x^2+1). Without this they would vanish, or lose the signs that hold them together. */
export function equation(element: Element | undefined): string {
  if (!element) return "";
  const part = (name: string) => equation(child(element, name)).trim();
  const setting = (name: string) => attribute(child(element, `${element.name}Pr`, name), "val");
  const parts = (name: string) => childrenOf(element).filter((c) => c.name === name).map((c) => equation(c).trim());
  switch (element.name) {
    case "t": return element.children.filter((c) => typeof c === "string").join("");
    case "f": return `${group(part("num"))}/${group(part("den"))}`;
    case "sSup": return `${group(part("e"))}^${group(part("sup"))}`;
    case "sSub": return `${group(part("e"))}_${group(part("sub"))}`;
    case "sSubSup": return `${group(part("e"))}_${group(part("sub"))}^${group(part("sup"))}`;
    case "limLow": case "limUpp": return `${part("e")}_${group(part("lim"))}`;
    case "rad": return `${part("deg")}√${group(part("e"))}`;
    case "nary": return `${setting("chr") ?? "∫"}${part("sub") && `_${group(part("sub"))}`}${part("sup") && `^${group(part("sup"))}`} ${part("e")}`;
    case "func": return `${part("fName")} ${part("e")}`;
    case "acc": return `${part("e")}${setting("chr") ?? "\u0302"}`;
    // The brackets are settings, and round ones aren't written down at all.
    case "d": return `${setting("begChr") ?? "("}${parts("e").join(setting("sepChr") ?? "|")}${setting("endChr") ?? ")"}`;
    case "m": return `[${parts("mr").join("; ")}]`;
    case "mr": return parts("e").join(", ");
    case "eqArr": return parts("e").join("\n");
    default: return childrenOf(element).map(equation).join("");
  }
}

/** Brackets round anything longer than one name or number, unless it has some already. */
const group = (text: string) => (/^(?:[\p{L}\p{M}]|[\p{N}.]+|\([^()]*\))?$/u.test(text) ? text : `(${text})`);
