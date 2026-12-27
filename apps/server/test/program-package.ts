import { createHash } from "node:crypto";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { gzipSync } from "node:zlib";
import type { ProgramPackage } from "../src/connections/copilot/program.ts";

/** A tar archive as npm makes them, with other files around the ones that are given. */
function archive(files: Record<string, Buffer>): Buffer {
  const entry = (name: string, content: Buffer) => {
    const header = Buffer.alloc(512);
    header.write(name, 0);
    header.write(`${content.length.toString(8).padStart(11, "0")} `, 124);
    header.write("0", 156);
    return [header, content, Buffer.alloc((512 - (content.length % 512)) % 512)];
  };
  const system = `${process.platform}-${process.arch}`;
  return gzipSync(Buffer.concat([
    ...entry("package/package.json", Buffer.from("{}")), ...entry("../../outside", Buffer.from("no")), ...entry("package/empty", Buffer.alloc(0)),
    ...Object.entries(files).flatMap(([name, content]) => entry(`package/prebuilds/${system}/${name}`, content)),
    ...entry("package/after", Buffer.alloc(1024)), Buffer.alloc(1024),
  ]), { level: 1 });
}

/** Stands in for npm. `answer` changes what it sends. */
export async function serveProgram(files: Record<string, Buffer>, answer: (body: Buffer) => Buffer | "nothing" | "half" = (body) => body): Promise<{ source: ProgramPackage; asked: () => number; close: () => void }> {
  const body = archive(files);
  let asked = 0;
  const server = createServer((_, reply) => {
    asked++;
    const sent = answer(body);
    if (sent === "nothing") { reply.writeHead(404).end(); return; }
    reply.writeHead(200, { "content-length": body.length });
    if (sent === "half") reply.write(body.subarray(0, body.length / 2)); else reply.end(sent);
  });
  await new Promise<void>((ready) => { server.listen(0, "127.0.0.1", ready); });
  const source = { version: "2.0.0", url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/`, integrity: `sha512-${createHash("sha512").update(body).digest("base64")}` };
  return { source, asked: () => asked, close: () => { server.closeAllConnections(); server.close(); } };
}
