import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { drawDiscs } from "../../web/src/art/discs.ts";
import { icns, ico, Picture, png } from "./picture.ts";

const BLACK = 0x000000, PINK = 0xff4fa0, BLUE = 0x3d8bff;

/** The two discs on a square of `grid` cells. A cell is always a whole number of pixels, which keeps every size sharp. */
interface Drawing { grid: number; disc: number; distance: number }

/** The width of the rounded black plate for each size of a Mac icon. The rest is a margin, as in Apple's own icons. */
const MAC_PLATE: Record<number, number> = { 16: 14, 32: 28, 64: 56, 128: 104, 256: 208, 512: 412, 1024: 824 };
const MAC_SMALLEST: Drawing = { grid: 16, disc: 8, distance: 4 };
const MAC: Drawing = { grid: 32, disc: 14, distance: 8 };

/** Elsewhere the tile reaches the edges, so the discs can be larger. The finest grid that fits a size is used. */
const TILES: Drawing[] = [{ grid: 16, disc: 8, distance: 6 }, { grid: 20, disc: 10, distance: 6 }, { grid: 24, disc: 12, distance: 8 }, { grid: 32, disc: 16, distance: 10 }];
const WINDOWS = [16, 20, 24, 32, 40, 48, 64, 96, 128, 256];

/** Writes icon.icns for a Mac, icon.ico for Windows and icon.png for Linux into `folder`. */
export async function drawIcons(folder: string): Promise<void> {
  await mkdir(folder, { recursive: true });
  await writeFile(join(folder, "icon.icns"), icns(Object.keys(MAC_PLATE).map((size) => macIcon(Number(size)))));
  await writeFile(join(folder, "icon.ico"), ico(WINDOWS.map(tileIcon)));
  await writeFile(join(folder, "icon.png"), png(tileIcon(512)));
}

function macIcon(size: number): Picture {
  const picture = new Picture(size);
  picture.shape(roundedSquare(size, MAC_PLATE[size]!), BLACK);
  discs(picture, size === 16 ? MAC_SMALLEST : MAC);
  return picture;
}

/** A black tile with Slate's notched corners. */
function tileIcon(size: number): Picture {
  const picture = new Picture(size), drawing = TILES.findLast((tile) => size % tile.grid === 0)!;
  const { grid } = drawing, cell = size / grid, notch = grid < 24 ? [1] : [2, 1];
  for (let y = 0; y < grid; y++) {
    const cut = notch[Math.min(y, grid - 1 - y)] ?? 0;
    for (let x = cut; x < grid - cut; x++) picture.square(x * cell, y * cell, cell, BLACK);
  }
  discs(picture, drawing);
  return picture;
}

function discs(picture: Picture, { grid, disc, distance }: Drawing): void {
  const cell = picture.size / grid;
  drawDiscs(grid, grid, { radius: disc / 2, distance, solid: true }, (x, y, colour) => picture.square(x * cell, y * cell, cell, colour === "learned" ? PINK : BLUE));
}

/** Apple's corners flatten out sooner than a quarter circle does, hence the power above 2. */
function roundedSquare(size: number, side: number): (x: number, y: number) => boolean {
  const middle = size / 2, half = side / 2, corner = side * 0.24;
  const past = (distance: number) => Math.max(0, distance - half + corner) / corner;
  return (x, y) => past(Math.abs(x - middle)) ** 2.4 + past(Math.abs(y - middle)) ** 2.4 <= 1;
}
