import { join } from "node:path";
import { utilityProcess } from "electron";
import { KEY } from "@snow/server/src/http/guard.ts";

export interface Server {
  url: string;
  /** What every request has to bring, so that nobody else on this computer can use the server. */
  headers: Record<string, string>;
  close(): Promise<void>;
}
export type Started = { url: string; key: string } | { error: string };

/** Long enough for any save to finish. After it, whatever is stuck is stopped. */
const CLOSE_WITHIN_MS = 5000;
/** Tells the server that this copy came from the Microsoft Store. */
export const STORE_COPY = "--store";

/**
 * Runs Snow Study's server in a process of its own, because reading a long PDF keeps it busy for seconds,
 * and the window would freeze if it had to wait. `onCrash` is called if it stops without being asked to.
 */
export function startServer({ data, store }: { data: string; store: boolean }, onCrash: () => void): Promise<Server> {
  const child = utilityProcess.fork(join(import.meta.dirname, "server-process.js"), [data, ...(store ? [STORE_COPY] : [])], { serviceName: "Snow Study server" });
  let closing = false;
  const ended = new Promise<void>((resolve) => child.once("exit", () => resolve()));
  const close = async () => {
    closing = true;
    child.postMessage("close");
    const stuck = setTimeout(() => child.kill(), CLOSE_WITHIN_MS);
    await ended;
    clearTimeout(stuck);
  };
  return new Promise((resolve, reject) => {
    void ended.then(() => reject(new Error("Snow Study's server stopped while it was starting.")));
    child.once("message", (reply: Started) => {
      if ("error" in reply) { child.kill(); reject(new Error(reply.error)); return; }
      void ended.then(() => { if (!closing) onCrash(); });
      resolve({ url: reply.url, headers: { [KEY]: reply.key }, close });
    });
  });
}
