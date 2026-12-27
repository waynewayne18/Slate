import { randomBytes } from "node:crypto";
import { join } from "node:path";
import { getCACertificates, setDefaultCACertificates } from "node:tls";
import { startServer } from "@slate/server/src/start.ts";
import type { Started, STORE_COPY } from "./server.ts";

/** Fixed when the app is built: see scripts/build.ts. */
declare const CLAUDE_CODE: boolean, VERSION: string;

/** The same at every start, because what the page keeps in its own storage, such as a half-written answer, belongs to one port. */
const PORT = 4313;

const main = process.parentPort, key = randomBytes(32).toString("base64url");
const tell = (message: Started) => main.postMessage(message);
const open = (port: number) => startServer({ data: process.argv[2]!, web: join(import.meta.dirname, "web"), version: VERSION, port, key, claudeCode: CLAUDE_CODE, store: process.argv[3] === ("--store" satisfies typeof STORE_COPY) });
try {
  const server = await open(PORT).catch(() => open(0));
  main.once("message", () => { void server.close().finally(() => process.exit()); });
  tell({ url: server.url, key });
  trustSystem();
} catch (error) {
  tell({ error: error instanceof Error ? error.message : String(error) });
}

/** Some antivirus programs and campus networks re-sign web traffic. The system trusts their certificate, and Node alone would refuse every AI. */
function trustSystem(): void {
  try { setDefaultCACertificates([...getCACertificates("default"), ...getCACertificates("system")]); } catch { /* Node's own list is still in use, and most networks need no other. */ }
}
