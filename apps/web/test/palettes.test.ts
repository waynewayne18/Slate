import { readFileSync } from "node:fs";
import { Colors } from "@snow/shared";
import { describe, expect, it } from "vitest";

const read = (file: string) => readFileSync(new URL(`../src/styles/${file}`, import.meta.url), "utf8");
const palettes = read("palettes.css"), tokens = read("tokens.css");

type Mode = "light" | "dark";
type Rgb = [number, number, number];

/** The value of a name in a block of CSS, for one mode. */
function value(block: string, name: string, mode: Mode): string {
  const text = new RegExp(`${name}: ([^;]+);`).exec(block)?.[1] ?? "";
  const [, light, dark] = /^light-dark\((\S+), (\S+)\)$/.exec(text) ?? [];
  const color = (mode === "light" ? light : dark) ?? text;
  if (!/^#([\da-f]{3}|[\da-f]{6})$/.test(color)) throw new Error(`${name} has no colour in ${mode} mode`);
  return color.length === 4 ? color.replace(/[\da-f]/g, "$&$&") : color;
}
const blockOf = (css: string, selector: string) => css.split(`${selector} {`)[1]?.split("\n}")[0] ?? "";

const linear = (hex: string) => [1, 3, 5].map((at) => { const c = parseInt(hex.slice(at, at + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }) as Rgb;
const brightness = (hex: string) => { const [r, g, b] = linear(hex); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
/** As WCAG 2 counts it. */
function contrast(a: string, b: string): number {
  const [low, high] = [brightness(a), brightness(b)].sort((x, y) => x - y) as [number, number];
  return (high + 0.05) / (low + 0.05);
}

/** What each kind of colour blindness makes of red, green and blue: Machado, Oliveira and Fernandes (2009). */
const SIGHT: Record<string, Rgb[]> = {
  "full colour": [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  protanopia: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deuteranopia: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  tritanopia: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
};
function oklab([r, g, b]: Rgb): Rgb {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.0782717662 * m - 0.808675766 * s];
}
function difference(a: string, b: string, sight: Rgb[]): number {
  const [x, y] = [a, b].map((hex) => { const seen = linear(hex); return oklab(sight.map((row) => Math.max(0, row[0] * seen[0] + row[1] * seen[1] + row[2] * seen[2])) as Rgb); }) as [Rgb, Rgb];
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
}

describe.each(Colors.options.flatMap((colors) => (["light", "dark"] as const).map((mode) => ({ colors, mode }))))("$colors in $mode mode", ({ colors, mode }) => {
  const block = blockOf(palettes, `\n[data-colors="${colors}"]`), grounds = blockOf(tokens, mode === "light" ? `:root[data-theme="light"]` : ":root");
  // A calm pair brings a page of its own.
  const own = blockOf(palettes, `:root[data-colors="${colors}"]`), ground = (name: string) => value(own || grounds, name, mode);

  it.each(["--learned", "--ahead"])("%s can be read, and seen on the page", (name) => {
    // Black goes on a fill unless the pair says otherwise.
    const fill = value(block, name, mode), on = block.includes(`${name.replace("--", "--on-")}:`) ? value(block, name.replace("--", "--on-"), mode) : "#000000", text = value(block, `${name}-text`, mode), wash = value(block, `${name}-wash`, mode);
    expect(contrast(on, fill)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(fill, ground("--ground"))).toBeGreaterThanOrEqual(3);
    for (const under of [ground("--ground"), ground("--panel"), ground("--raise"), wash]) expect(contrast(text, under)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(ground("--ink"), wash)).toBeGreaterThanOrEqual(7);
    for (const under of [ground("--ground"), ground("--panel"), ground("--raise"), wash]) expect(contrast(ground("--soft"), under)).toBeGreaterThanOrEqual(4.5);
  });
  it.each(Object.keys(SIGHT))("tells what is learned from what is ahead with %s", (sight) => {
    expect(difference(value(block, "--learned", mode), value(block, "--ahead", mode), SIGHT[sight]!)).toBeGreaterThan(0.08);
  });
});
