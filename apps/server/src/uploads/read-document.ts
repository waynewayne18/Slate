import { extname, join } from "node:path";
import { Worker } from "node:worker_threads";
import type { DocumentJob } from "./document-worker.ts";

const LONGEST = 2 * 60_000;
const MOST_MEMORY_MB = 1024;
/** The desktop app bundles the worker beside the server, so it has the same ending as this file. */
const program = join(import.meta.dirname, `document-worker${extname(import.meta.filename)}`);

/**
 * Reads a document in another thread. A big one doesn't hold up the rest of Snow Study, and one made to do harm runs into a limit.
 * An error's message is all that comes back out of a thread, so it says in a word or two what was wrong.
 */
export const readDocument = (job: DocumentJob) => new Promise<string>((resolve, reject) => {
  const worker = new Worker(program, { workerData: job, resourceLimits: { maxOldGenerationSizeMb: MOST_MEMORY_MB } });
  const stop = (why: string) => { reject(new Error(why)); void worker.terminate(); };
  const clock = setTimeout(stop, LONGEST, "too slow");
  // The limit above leaves out what packed data is opened into, so the whole program is weighed as well.
  const before = process.memoryUsage.rss();
  const scales = setInterval(() => { if (process.memoryUsage.rss() - before > MOST_MEMORY_MB * 1024 ** 2) stop("too big"); }, 200);
  worker.once("message", resolve);
  worker.once("error", (error: NodeJS.ErrnoException) => { reject(error.code === "ERR_WORKER_OUT_OF_MEMORY" ? new Error("too big") : error); });
  worker.once("exit", () => { clearTimeout(clock); clearInterval(scales); });
});
