import type { ConnectionInfo } from "@snow/shared";
import { SnowError } from "@snow/shared";
import type { Connection } from "../connection.ts";
import { findClaude, signInStatus, terminalFolders, type SignIn } from "./program.ts";
import { ClaudeCode } from "./provider.ts";

const id = "claude-code";
const models = [{ id: "claude-opus-5-6", name: "Claude Opus 5.6" }, { id: "claude-sonnet-5-6", name: "Claude Sonnet 5.6" }, { id: "claude-haiku-5-5", name: "Claude Haiku 5.5 (uses the least)" }];
const FRESH_FOR = 10_000;
interface State { program?: string; signIn?: SignIn }

/**
 * Uses the Claude Code that the student installed and signed in to themselves. Snow Study never sees that sign-in.
 * It is only for a person's own build: Anthropic hasn't confirmed that an app shared with others may do this.
 */
export function claudeCodeConnection(): Connection {
  const closing = new AbortController(), running = new Set<Promise<unknown>>();
  let checked = 0, state: Promise<State> = Promise.resolve({}), others: Promise<string[]> | undefined;
  const check = (now = Date.now()): Promise<State> => {
    if (now - checked > FRESH_FOR) {
      checked = now;
      state = findClaude(() => (others ??= terminalFolders())).then(async (program) => (program ? { program, signIn: await signInStatus(program) } : {}));
    }
    return state;
  };

  const info = async (): Promise<ConnectionInfo> => {
    const { signIn } = await check(), ready = signIn?.loggedIn ?? false;
    return {
      id, name: "Claude Code", about: "Uses the Claude Code you have installed and signed in to on this computer.", setup: "installed", ready, models,
      detail: !signIn ? "Snow Study can't find Claude Code on this computer." : !ready ? "Open a terminal, run claude and sign in, then come back here." : signIn.email ? `Signed in as ${signIn.email}` : "Signed in",
      ...(signIn ? {} : { help: { label: "Install Claude Code", url: "https://code.claude.com/docs/en/setup" } }),
      ...(signIn && ["claude.ai", "oauth_token"].includes(signIn.authMethod) ? { plan: { name: "Claude plan", usageUrl: "https://claude.ai/settings/usage" } } : {}),
    };
  };
  return {
    id, info,
    async connect() {
      checked = 0;
      const { ready, detail } = await info();
      if (!ready) throw new SnowError(detail, "auth");
      return {};
    },
    async disconnect() { /* The sign-in belongs to Claude Code, which is left as it is. */ },
    async open(model) {
      const { program, signIn } = await check();
      if (!program || !signIn?.loggedIn) throw new SnowError((await info()).detail, "auth");
      return new ClaudeCode({ program, model: (models.find((m) => m.id === model) ?? models[0]!).id, stop: closing.signal, running });
    },
    async close() { closing.abort(); await Promise.allSettled(running); },
  };
}
