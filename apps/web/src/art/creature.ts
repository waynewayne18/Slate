/**
 * Every topic gets its own pixel creature, put together from hand-drawn parts chosen by its name.
 * Parts are the left half of the picture. The right half is its mirror.
 *
 * "#" skin   "%" darker skin   "o" white   "x" black   "." empty
 */
const HALF = 8;
export const SIZE = 16;

interface Body { rows: string[]; eyes: number; mouth: number; top: number }
const BODIES: Body[] = [
  { // ghost
    eyes: 6, mouth: 10, top: 2,
    rows: ["........", "........", ".....###", "...#####", "..######", ".#######", ".#######", ".#######", ".#######", ".#######", ".#######", ".#######", ".#######", ".#######", ".##.##.#", "..#..#.."],
  },
  { // cat
    eyes: 5, mouth: 8, top: 3,
    rows: [".#......", ".##.....", ".####...", ".#######", ".#######", ".#######", ".#######", ".#######", ".#######", "..######", "...#####", "..######", "..######", "..######", "..##.###", "..##...."],
  },
  { // robot
    eyes: 4, mouth: 7, top: 2,
    rows: ["........", "........", "..######", ".#######", ".#######", ".#######", ".#######", ".#######", "..######", ".....###", ".#######", "#.######", "#.######", "..######", "...##...", "..###..."],
  },
  { // jellyfish
    eyes: 5, mouth: 8, top: 1,
    rows: ["........", "....####", "..######", ".#######", "########", "########", "########", "########", ".#######", "..#.##.#", "..#.##.#", ".##.#..#", ".#..#..#", ".#..##.#", "..#..#..", "........"],
  },
  { // owl
    eyes: 5, mouth: 8, top: 3,
    rows: ["........", ".##.....", ".###....", ".#######", ".#######", ".#######", ".#######", ".#######", "########", "########", "########", "#.######", "..######", "...#####", "....##..", "...###.."],
  },
  { // slime
    eyes: 8, mouth: 11, top: 4,
    rows: ["........", "........", "........", "........", "......##", "....####", "...#####", "..######", ".#######", ".#######", "########", "########", "########", "########", ".#######", "........"],
  },
  { // sprout
    eyes: 5, mouth: 8, top: 2,
    rows: ["........", "........", ".....###", "....####", "...#####", "...#####", "...#####", "#..#####", "##.#####", ".#######", "..######", "...#####", "...#####", "...#####", "...##...", "..###..."],
  },
  { // crab
    eyes: 6, mouth: 9, top: 4,
    rows: ["........", "#.#.....", "###.....", ".#......", ".#..####", ".#######", "..######", ".#######", ".#######", ".#######", "..######", "...#####", "..#.#.##", ".#..#...", ".#.##...", "........"],
  },
];

/** Drawn from the row above the head downwards, against the centre line. */
const TOPS: string[][] = [
  [],
  [".......o", ".......%"],                    // antenna
  ["....o...", "....%..."],                    // two antennae
  ["......#%", ".......%"],                    // sprig
  ["....#.##", "....####"],                    // crown
  ["...#....", "...##..."],                    // horns
];
/** Each is drawn from the body's eye row, starting at the column given. */
const EYES: Part[] = [
  { at: 3, rows: ["ooo", "oxx", "oxx"] },
  { at: 4, rows: ["oo", "ox", "ox"] },
  { at: 4, rows: [".x", "x."] },
  { at: 4, rows: ["xx", "xx"] },
  { at: 6, rows: ["oo", "ox", "oo"] },         // one eye, in the middle
  { at: 2, rows: ["xxxxxx", "xoxxxx"] },       // visor
];
const MOUTHS: Part[] = [
  { at: 5, rows: ["x..", ".xx"] },
  { at: 6, rows: ["xx"] },
  { at: 5, rows: ["xxx", ".o."] },
  { at: 7, rows: ["x", "x"] },
];
const MARKINGS: ((row: number, column: number) => boolean)[] = [
  () => false,
  (row) => row % 3 === 0,
  (row, column) => (row * 5 + column * 3) % 7 === 0,
  (row, column) => column > 4 && row > 9,
];

/** A spread-out number for a name (FNV-1a), so close names get different creatures. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (const char of text.toLowerCase()) h = Math.imul(h ^ char.codePointAt(0)!, 0x01000193);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return (h ^ (h >>> 12)) >>> 0;
}

/** Takes the place of a creature's own eyes and mouth. Rows are the left half here too, and count from the creature's eye row and mouth row. */
export interface Face {
  eyes: Part; mouth: Part;
  /** What isn't the same on both sides, such as a tear or a wink. It is drawn last, at a column of the whole picture and a row from the top. */
  extra?: Part[];
}
interface Part { at: number; /** Counts from the row the part belongs to. */ down?: number; rows: string[] }

/** The finished picture as rows of the characters above. */
export function drawCreature(name: string, face?: Face): string[] {
  let seed = hash(name);
  const pick = <T>(items: readonly T[]): T => { const item = items[seed % items.length]!; seed = Math.floor(seed / items.length); return item; };
  const body = pick(BODIES), top = pick(TOPS), eyes = pick(EYES), mouth = pick(MOUTHS), marked = pick(MARKINGS);
  const half = body.rows.map((row, y) => [...row].map((c, x) => (c === "#" && marked(y, x) ? "%" : c)));
  const stamp = (rows: string[], y: number, x: number) => rows.forEach((row, dy) => [...row].forEach((c, dx) => { if (c !== "." && half[y + dy]) half[y + dy]![x + dx] = c; }));
  stamp(top, body.top - top.length, 0);
  const { eyes: look, mouth: lips, extra = [] } = face ?? { eyes, mouth };
  stamp(look.rows, body.eyes + (look.down ?? 0), look.at);
  stamp(lips.rows, body.mouth + 1 + (lips.down ?? 0), lips.at);
  const whole = half.map((row) => [...row.slice(0, HALF), ...row.slice(0, HALF).reverse()]);
  for (const { rows, at, down = 0 } of extra) rows.forEach((row, dy) => [...row].forEach((c, dx) => { if (c !== ".") whole[down + dy]![at + dx] = c; }));
  return whole.map((row) => row.join(""));
}
