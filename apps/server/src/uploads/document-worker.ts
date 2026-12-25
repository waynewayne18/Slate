import { parentPort, workerData } from "node:worker_threads";
import { readOffice } from "./office.ts";
import { readPdf } from "./pdf.ts";

/** Runs in a thread of its own: see `readDocument`. */
export interface DocumentJob { kind: "pdf" | "office"; data: Uint8Array }

const { kind, data } = workerData as DocumentJob;
parentPort!.postMessage(await (kind === "pdf" ? readPdf(data) : readOffice(data)));
