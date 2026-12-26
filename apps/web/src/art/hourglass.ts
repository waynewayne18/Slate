/** In cells. The glass is as wide at its plates as it is high from there to the neck, more or less. */
export const WIDTH = 19, HEIGHT = 27;
const MIDDLE = (WIDTH - 1) / 2, NECK = (HEIGHT - 1) / 2, PLATE = 2;
/** Half the width of the hollow, from the plate down to the neck. */
const HOLLOW = [7, 7, 7, 6, 6, 5, 4, 3, 2, 1, 0];

interface Cell { x: number; y: number }
/** The hollow of one half. */
const half = (side: -1 | 1): Cell[] => HOLLOW.flatMap((wide, i) => Array.from({ length: 2 * wide + 1 }, (_, n) => ({ x: MIDDLE - wide + n, y: NECK + side * (HOLLOW.length - i) })));
const fromMiddle = (x: number) => Math.abs(x - MIDDLE);
/** The sand sinks in the middle first, and piles up there first. */
const sinking = half(-1).sort((a, b) => a.y + fromMiddle(a.x) * 0.35 - b.y - fromMiddle(b.x) * 0.35);
const piling = half(1).sort((a, b) => b.y - fromMiddle(b.x) * 0.6 - a.y + fromMiddle(a.x) * 0.6);

/** Rows of characters: "f" is the frame, "a" the sand still to fall, "p" the sand that has fallen. `frame` moves the stream of sand, and without one there is none. */
export function drawHourglass(share: number, frame?: number): string[] {
  const rows = Array.from({ length: HEIGHT }, () => Array<string>(WIDTH).fill("."));
  const put = (cell: Cell, char: string) => { rows[cell.y]![cell.x] = char; };
  for (let y = 0; y < PLATE; y++) for (let x = 0; x < WIDTH; x++) { put({ x, y }, "f"); put({ x, y: HEIGHT - 1 - y }, "f"); }
  HOLLOW.forEach((wide, i) => {
    // Where the glass gets narrower by more than one cell, or not at all, its wall still has to be closed.
    for (const y of [PLATE + i, HEIGHT - 1 - PLATE - i]) { put({ x: MIDDLE - wide - 1, y }, "f"); put({ x: MIDDLE + wide + 1, y }, "f"); }
  });
  put({ x: MIDDLE - 1, y: NECK }, "f"); put({ x: MIDDLE + 1, y: NECK }, "f");
  const down = Math.round(share * sinking.length);
  for (const cell of sinking.slice(down)) put(cell, "a");
  if (frame !== undefined && share < 1) for (let y = NECK; y < HEIGHT - PLATE; y++) if ((y - frame) % 3 !== 0) put({ x: MIDDLE, y }, "p");
  for (const cell of piling.slice(0, down)) put(cell, "p");
  return rows.map((row) => row.join(""));
}
