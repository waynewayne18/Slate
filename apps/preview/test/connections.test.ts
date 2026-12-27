import { expect, it } from "vitest";
import { keyConnections, openRouterConnection } from "../../server/src/connections/chat-completions/index.ts";
import { chatGptConnection } from "../../server/src/connections/chatgpt/index.ts";
import { claudeApiConnection } from "../../server/src/connections/claude-api/index.ts";
import { copilotConnection } from "../../server/src/connections/copilot/index.ts";
import { signedOut } from "../src/connections.ts";

it("shows the connections in the app's own words", async () => {
  const secrets = { get: async () => undefined, set: async () => undefined };
  const real = [chatGptConnection({ secrets }), copilotConnection({ secrets, data: "/nowhere" }), openRouterConnection({ secrets }), claudeApiConnection({ secrets }), ...keyConnections({ secrets })];
  expect(signedOut).toEqual(await Promise.all(real.map((c) => c.info())));
});
