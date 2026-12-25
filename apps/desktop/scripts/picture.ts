import { deflateSync, crc32 } from "node:zlib";

const WHOLE = 255;
/** Samples along each side of a pixel, for the edge of a curve. */
const FINE = 8;

/** A square picture. It starts out see-through. */
export class Picture {
  /** Red, green, blue and opacity for each pixel, from the top left. */
  readonly pixels: Buffer;
  constructor(readonly size: number) { this.pixels = Buffer.alloc(size * size * 4); }

  /** Paints a square whose top left corner is at `x`, `y`. */
  square(x: number, y: number, side: number, colour: number): void {
    for (let row = y; row < y + side; row++) for (let column = x; column < x + side; column++) this.pixel(column, row, colour, WHOLE);
  }

  /** Paints wherever `inside` is true, with a smooth edge. */
  shape(inside: (x: number, y: number) => boolean, colour: number): void {
    for (let y = 0; y < this.size; y++) for (let x = 0; x < this.size; x++) {
      let hits = 0;
      for (let i = 0; i < FINE * FINE; i++) if (inside(x + ((i % FINE) + 0.5) / FINE, y + (Math.floor(i / FINE) + 0.5) / FINE)) hits++;
      if (hits) this.pixel(x, y, colour, Math.round((hits / FINE ** 2) * WHOLE));
    }
  }

  private pixel(x: number, y: number, colour: number, opacity: number): void {
    this.pixels.writeUInt32BE(((colour << 8) | opacity) >>> 0, (y * this.size + x) * 4);
  }

  /** One value of every pixel: 0 red, 1 green, 2 blue, 3 opacity. */
  channel(index: number): Buffer { return Buffer.from(Array.from({ length: this.size ** 2 }, (_, i) => this.pixels[i * 4 + index]!)); }
}

export function png(picture: Picture): Buffer {
  const { size, pixels } = picture;
  const header = Buffer.concat([uint32(size), uint32(size), Buffer.from([8, 6, 0, 0, 0])]);
  const rows = Array.from({ length: size }, (_, y) => [Buffer.from([0]), pixels.subarray(y * size * 4, (y + 1) * size * 4)]).flat();
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    return Buffer.concat([uint32(data.length), body, uint32(crc32(body))]);
  };
  return Buffer.concat([Buffer.from("\x89PNG\r\n\x1a\n", "latin1"), chunk("IHDR", header), chunk("IDAT", deflateSync(Buffer.concat(rows), { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

/** For Windows. Only the largest size is a PNG, because older parts of Windows can't read a small one. */
export function ico(pictures: readonly Picture[]): Buffer {
  const images = pictures.map((picture) => (picture.size === 256 ? png(picture) : bitmap(picture)));
  let offset = 6 + 16 * images.length;
  const entries = images.map((image, i) => {
    const side = pictures[i]!.size % 256, entry = Buffer.from([side, side, 0, 0, 1, 0, 32, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    entry.writeUInt32LE(image.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += image.length;
    return entry;
  });
  return Buffer.concat([Buffer.from([0, 0, 1, 0, images.length, 0]), ...entries, ...images]);
}

/** Windows' own format: blue first, bottom row first, then an old one-bit mask that the opacity has replaced. */
function bitmap({ size, pixels }: Picture): Buffer {
  const header = Buffer.alloc(40);
  header.writeUInt32LE(40, 0);
  header.writeInt32LE(size, 4);
  header.writeInt32LE(size * 2, 8);
  header.writeUInt16LE(1, 12);
  header.writeUInt16LE(32, 14);
  const rows = Array.from({ length: size }, (_, y) => Buffer.from(pixels.subarray((size - 1 - y) * size * 4, (size - y) * size * 4)));
  for (const row of rows) for (let i = 0; i < row.length; i += 4) row.writeUInt32LE(((row[i + 3]! << 24) | (row[i]! << 16) | (row[i + 1]! << 8) | row[i + 2]!) >>> 0, i);
  return Buffer.concat([header, ...rows, Buffer.alloc(Math.ceil(size / 32) * 4 * size)]);
}

/** Apple's names for each size. Some sizes have two, one of them for the size below on a sharper screen. */
const APPLE: Record<number, string[]> = { 32: ["ic11"], 64: ["ic12"], 128: ["ic07"], 256: ["ic08", "ic13"], 512: ["ic09", "ic14"], 1024: ["ic10"] };
/** The two smallest sizes are only shown in the older form: colours in one part, opacity in another. */
const APPLE_SMALL: Record<number, [string, string]> = { 16: ["is32", "s8mk"], 32: ["il32", "l8mk"] };

/** For a Mac. */
export function icns(pictures: readonly Picture[]): Buffer {
  const part = (type: string, data: Buffer) => Buffer.concat([Buffer.from(type), uint32(data.length + 8), data]);
  const parts = pictures.flatMap((picture) => {
    const small = APPLE_SMALL[picture.size];
    return [
      ...(small ? [part(small[0], Buffer.concat([0, 1, 2].map((i) => asRuns(picture.channel(i))))), part(small[1], picture.channel(3))] : []),
      ...(APPLE[picture.size] ?? []).map((type) => part(type, png(picture))),
    ];
  });
  return part("icns", Buffer.concat(parts));
}

/** The older form is packed in runs. Runs of unpacked values are allowed, and small enough here. */
function asRuns(values: Buffer): Buffer {
  const runs: Buffer[] = [];
  for (let i = 0; i < values.length; i += 128) { const run = values.subarray(i, i + 128); runs.push(Buffer.from([run.length - 1]), run); }
  return Buffer.concat(runs);
}

function uint32(value: number): Buffer { const bytes = Buffer.alloc(4); bytes.writeUInt32BE(value); return bytes; }
