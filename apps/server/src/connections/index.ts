import { SnowError } from "@snow/shared";
import type { Connections } from "@snow/core";
import { keyConnections, openRouterConnection } from "./chat-completions/index.ts";
import { chatGptConnection } from "./chatgpt/index.ts";
import { claudeApiConnection } from "./claude-api/index.ts";
import { claudeCodeConnection } from "./claude-code/index.ts";
import type { Connection, Secrets } from "./connection.ts";
import { copilotConnection } from "./copilot/index.ts";
import type { ProgramPackage } from "./copilot/program.ts";
import { creditsConnection } from "./snow-credits/index.ts";

export interface ConnectionOptions {
  secrets: Secrets;
  /** The full path of the data folder. */
  data: string;
  claudeCode: boolean;
  /** GitHub's program for Copilot, for a copy that can fetch it. */
  copilotProgram?: ProgramPackage | undefined;
  /** The address of the server for Snow Study's own credits. Without one there are none: see docs/adr/007. */
  creditsServer?: string | undefined;
}

/** Every way this copy of Snow Study can reach an AI, in the order the app shows them. */
export function createConnections({ secrets, data, claudeCode, copilotProgram, creditsServer }: ConnectionOptions) {
  const copilot = copilotConnection({ secrets, data, program: copilotProgram });
  return joinConnections([
    // Someone who switched this on did it to use it.
    ...(claudeCode ? [claudeCodeConnection()] : []),
    chatGptConnection({ secrets }),
    ...(creditsServer ? [creditsConnection({ secrets, server: creditsServer })] : []),
    // Of the free ones, the quickest to set up comes first.
    openRouterConnection({ secrets }),
    // GitHub doesn't make its program for every system.
    ...(copilot.available ? [copilot] : []),
    claudeApiConnection({ secrets }),
    ...keyConnections({ secrets }),
  ]);
}

const noCredits = (): never => { throw new SnowError("There are no credits for this AI.", "invalid"); };

function joinConnections(all: readonly Connection[]): Connections & { close(): Promise<void> } {
  const find = (id: string) => {
    const connection = all.find((c) => c.id === id);
    if (!connection) throw new SnowError("That AI isn't available in this copy of Snow Study. Choose another on the Your AI page.", "missing");
    return connection;
  };
  return {
    list: () => Promise.all(all.map((c) => c.info())),
    connect: async (id, key) => find(id).connect(key),
    disconnect: async (id) => find(id).disconnect(),
    buy: async (id, pack) => (find(id).buy ?? noCredits)(pack),
    creditsCode: async (id) => (find(id).creditsCode ?? noCredits)(),
    open: async (id, model) => find(id).open(model),
    close: async () => { await Promise.all(all.map((c) => c.close?.())); },
  };
}
