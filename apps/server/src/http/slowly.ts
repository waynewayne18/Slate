import { PassThrough } from "node:stream";
import type { FastifyReply } from "fastify";
import { toProblem } from "./problems.ts";

const BEAT = 10_000;
type Send = (event: { text: string } | { status: string }) => void;

/**
 * For anything that waits for an AI, which can take minutes. The reply is one JSON object a line, ending with `done` or `error`.
 * Safari gives up after a minute without a byte, so a blank line goes out while there is nothing to say.
 */
export function slowly(reply: FastifyReply, work: (send: Send) => Promise<unknown>): FastifyReply {
  const lines = new PassThrough();
  const send = (event: object) => { lines.write(`${JSON.stringify(event)}\n`); };
  const beat = setInterval(() => { lines.write("\n"); }, BEAT);
  // The work carries on if the page is closed, because its result is saved too.
  work(send).then((done) => { send({ done }); }, (error: unknown) => { send({ error: toProblem(error).body }); }).finally(() => { clearInterval(beat); lines.end(); });
  return reply.type("application/x-ndjson").send(lines);
}
