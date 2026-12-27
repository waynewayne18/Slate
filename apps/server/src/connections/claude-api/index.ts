import Anthropic from "@anthropic-ai/sdk";
import { SnowError } from "@snow/shared";
import type { Connection, Secrets } from "../connection.ts";
import { explain } from "./problems.ts";
import { ClaudeApi } from "./provider.ts";

const id = "claude-api";
/** Not a Claude Code token (sk-ant-oat...): those would work here, but Anthropic doesn't allow other apps to use them. */
const API_KEY = /^(?!sk-ant-oat)[\w-]{20,}$/;
const models = [{ id: "claude-opus-5-6", name: "Claude Opus 5.6" }, { id: "claude-sonnet-5-6", name: "Claude Sonnet 5.6" }, { id: "claude-haiku-5-5", name: "Claude Haiku 5.5 (uses the least)" }];

export interface ClaudeApiOptions { secrets: Secrets; /** Lets a test stand in for the network. */ fetch?: typeof fetch }

/** Reaches Claude with the student's own API key. */
export function claudeApiConnection({ secrets, fetch }: ClaudeApiOptions): Connection {
  const client = (apiKey: string) => new Anthropic({
    apiKey, maxRetries: 5, ...(fetch ? { fetch } : {}),
    // Without these, settings another program left on this computer could send the key elsewhere or print the study material.
    authToken: null, baseURL: "https://api.anthropic.com", logLevel: "off",
  });
  return {
    id,
    async info() {
      const ready = Boolean(await secrets.get(id));
      return {
        id, name: "Claude", about: "Pay Anthropic for what you use, with a key of your own.", setup: "key", ready, models,
        detail: ready ? "Your key is saved on this computer." : "Paste a key here.",
        help: { label: "Create a key", url: "https://platform.claude.com/settings/keys" },
      };
    },
    async connect(pasted = "") {
      const key = pasted.trim();
      if (!API_KEY.test(key)) throw new SnowError("That isn't a whole API key. Copy one from platform.claude.com, then paste it here.", "invalid");
      // Listing the models is free, and fails if the key is wrong. Someone is waiting for the answer, so it doesn't keep trying.
      await client(key).models.list({ limit: 1 }, { maxRetries: 1, timeout: 20_000 }).catch((error: unknown) => { throw explain(error); });
      await secrets.set(id, key);
      return {};
    },
    disconnect: () => secrets.set(id, undefined),
    async open(model) {
      const key = await secrets.get(id);
      if (!key) throw new SnowError("Add your Claude API key on the Your AI page first.", "auth");
      // A model saved by an older version of Snow Study may be gone.
      return new ClaudeApi(client(key), (models.find((m) => m.id === model) ?? models[0]!).id);
    },
  };
}
