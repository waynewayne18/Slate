import { once } from "node:events";
import type { Writable } from "node:stream";
import { finished } from "node:stream/promises";

const BLOCK = 512;
const text = (header: Buffer, from: number, length: number) => header.toString("latin1", from, from + length).replace(/\0.*$/s, "");

/** Writes the wanted files of a tar archive as it arrives, and passes over the rest. The names in the archive are only compared, never used as a path. */
export async function unpack(chunks: AsyncIterable<Buffer>, places: ReadonlyMap<string, () => Writable>): Promise<void> {
  let rest: Buffer = Buffer.alloc(0), left = 0, padding = 0, out: Writable | undefined;
  for await (const chunk of chunks) {
    rest = rest.length ? Buffer.concat([rest, chunk]) : chunk;
    for (;;) {
      if (left > 0) {
        if (!rest.length) break;
        const piece = rest.subarray(0, left);
        rest = rest.subarray(piece.length);
        left -= piece.length;
        if (out && !out.write(piece)) await once(out, "drain");
        if (left === 0 && out) { out.end(); await finished(out); out = undefined; }
        continue;
      }
      if (rest.length < padding + BLOCK) break;
      const header = rest.subarray(padding, padding + BLOCK);
      rest = rest.subarray(padding + BLOCK);
      left = Number.parseInt(text(header, 124, 12), 8) || 0;
      padding = (BLOCK - (left % BLOCK)) % BLOCK;
      const folder = text(header, 345, 155), name = (folder && `${folder}/`) + text(header, 0, 100), kind = text(header, 156, 1);
      out = left > 0 && (kind === "" || kind === "0") ? places.get(name)?.() : undefined;
    }
  }
  out?.destroy();
}
