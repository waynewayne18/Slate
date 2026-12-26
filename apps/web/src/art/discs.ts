/** Ordered dithering: a cell is on when its threshold is below the wanted density. At one half this makes a checkerboard. */
const BAYER = [
  [0, 32, 8, 40, 2, 34, 10, 42], [48, 16, 56, 24, 50, 18, 58, 26], [12, 44, 4, 36, 14, 46, 6, 38], [60, 28, 52, 20, 62, 30, 54, 22],
  [3, 35, 11, 43, 1, 33, 9, 41], [51, 19, 59, 27, 49, 17, 57, 25], [15, 47, 7, 39, 13, 45, 5, 37], [63, 31, 55, 23, 61, 29, 53, 21],
];
const threshold = (x: number, y: number) => (BAYER[y & 7]![x & 7]! + 0.5) / 64;

export interface DiscsShape {
  /** In cells. */
  radius: number;
  /** Between the two centres, in cells. 0 puts one on top of the other. */
  distance: number;
  /** Fills them to their edges, for a picture too small to thin out nicely. */
  solid?: boolean;
}

/** Calls `cell` for every lit cell. The discs are solid where they meet and thin out towards their far sides. */
export function drawDiscs(columns: number, rows: number, { radius, distance, solid = false }: DiscsShape, cell: (x: number, y: number, color: "learned" | "ahead") => void): void {
  const middle = (columns - 1) / 2, cy = (rows - 1) / 2;
  const left = middle - distance / 2, right = middle + distance / 2;
  const inside = (x: number, y: number, cx: number) => (x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2;
  for (let y = 0; y < rows; y++) for (let x = 0; x < columns; x++) {
    const learned = inside(x, y, left), ahead = inside(x, y, right);
    const t = threshold(x, y);
    if (learned && ahead) cell(x, y, t < 0.5 ? "learned" : "ahead");
    else if (learned && (solid || t < fade((x - (left - radius)) / (2 * radius)))) cell(x, y, "learned");
    else if (ahead && (solid || t < fade((right + radius - x) / (2 * radius)))) cell(x, y, "ahead");
  }
}
/** Density from the far side (0) to the near side (1). */
const fade = (along: number) => Math.min(1, 0.12 + along * 1.7);

/** How far apart two equal discs must be for their shared area to be `share` of one disc. */
export function distanceFor(share: number, radius: number): number {
  let near = 0, far = 2 * radius;
  for (let i = 0; i < 24; i++) {
    const d = (near + far) / 2;
    const area = (2 * Math.acos(d / (2 * radius)) - (d / radius) * Math.sqrt(Math.max(0, 1 - (d / (2 * radius)) ** 2))) / Math.PI;
    if (area > share) near = d; else far = d;
  }
  return (near + far) / 2;
}
