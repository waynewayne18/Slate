import { SnowError } from "@snow/shared";
import type { Connections } from "@snow/core";
import { keyConnections, openRouterConnection } from "./chat-completions/index.ts";
import { chatGptConnection } from "./chatgpt/index.ts";
import { claudeApiConnection } from "./claude-api/index.ts";
import { claudeCodeConnection } from "./claude-code/index.ts";
import type { Connection, Secrets } from "./connection.ts";
import { copilotConnection, copilotIncluded } from "./copilot/index.ts";

export interface ConnectionOptions {
  secrets: Secrets;
  /** The full path of the data folder. */
  data: string;
  claudeCode: boolean;
}

/** Every way this copy of Snow Study can reach an AI, in the order Settings shows them. */
export const createConnections = ({ secrets, data, claudeCode }: ConnectionOptions) => joinConnections([
  // Someone who switched this on did it to use it.
  ...(claudeCode ? [claudeCodeConnection()] : []),
  chatGptConnection({ secrets }),
  ...(copilotIncluded() ? [copilotConnection({ secrets, data })] : []),
  openRouterConnection({ secrets }),
  claudeApiConnection({ secrets }),
  ...keyConnections({ secrets }),
]);

function joinConnections(all: readonly Connection[]): Connections & { close(): Promise<void> } {
  const find = (id: string) => {
    const connection = all.find((c) => c.id === id);
    if (!connection) throw new SnowError("That AI isn't available in this copy of Snow Study. Choose another in Settings.", "missing");
    return connection;
  };
  return {
    list: () => Promise.all(all.map((c) => c.info())),
    connect: async (id, key) => find(id).connect(key),
    disconnect: async (id) => find(id).disconnect(),
    open: async (id, model) => find(id).open(model),
    close: async () => { await Promise.all(all.map((c) => c.close?.())); },
  };
}
