import { createSnow, type SnowDeps } from "@snow/core";
import type { ProgramPackage } from "./connections/copilot/program.ts";
import { createConnections } from "./connections/index.ts";
import { makePdf } from "./export/notes-pdf.ts";
import { createApp } from "./http/app.ts";
import { noteBug } from "./http/problems.ts";
import { findOnCommons } from "./images/commons.ts";
import { DiskFiles } from "./storage/disk-files.ts";
import { SecretsFile } from "./storage/secrets.ts";
import { findOnGitHub } from "./updates/github.ts";
import { readUpload } from "./uploads/index.ts";

export interface StartOptions {
  /** Where everything the student makes is kept. */
  data: string;
  /** The built screens. */
  web: string;
  /** Of this copy of Snow Study, such as 0.1.0. */
  version: string;
  /** 0 picks a free one. */
  port: number;
  /** Adds the Claude Code already signed in on this computer. It is off by default: see docs/adr/002. */
  claudeCode?: boolean;
  /** Where GitHub's program for Copilot can be fetched. */
  copilotProgram?: ProgramPackage | undefined;
  /** The server for Snow Study's own credits. It is off by default: see docs/adr/007. */
  creditsServer?: string | undefined;
  /** It came from the Microsoft Store. */
  store?: boolean;
  /** Only requests that bring this get an answer. Without it, anyone who is logged in to this computer can reach Snow Study while it runs. */
  key?: string;
}

/** Starts Snow Study on this computer only. The desktop app and `npm start` both use this. A test can swap any of the `parts`. */
export async function startServer({ data, web, version, port, claudeCode = false, copilotProgram, creditsServer, store = false, key }: StartOptions, parts: Partial<SnowDeps> = {}): Promise<{ url: string; close(): Promise<void> }> {
  const files = await DiskFiles.open(data);
  const connections = createConnections({ secrets: new SecretsFile(data), data, claudeCode, copilotProgram, creditsServer });
  const app = createApp(createSnow({ files, connections, readUpload, makePdf, findImage: findOnCommons(), findRelease: findOnGitHub({ replaceable: !claudeCode }), version, store, onBug: noteBug, ...parts }), web, key);
  const close = async () => {
    await app.close();
    await connections.close();
    await files.settled();
  };
  try { return { url: await app.listen({ host: "127.0.0.1", port }), close }; } catch (error) { await close(); throw error; }
}
