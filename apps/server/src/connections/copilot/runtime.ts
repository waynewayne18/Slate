import { existsSync } from "node:fs";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { CopilotClient, RuntimeConnection, type CopilotSession, type CreateSessionOptions } from "@microsoft/copilot-sdk";
import { SnowError } from "@snow/shared";
import { oneAtATime } from "../in-turn.ts";

/**
 * Finds GitHub's Copilot runtime, a program that Snow Study starts and talks to through GitHub's SDK.
 * The desktop app has it in a folder beside the server. Elsewhere it is the one that npm installed.
 */
export function findRuntime(): string | undefined {
  const system = `${process.platform}-${process.arch}`, program = process.platform === "win32" ? "copilot-runtime.exe" : "copilot-runtime";
  // Electron can't start a program from inside its archive, so the app keeps this one outside.
  const folders = [join(import.meta.dirname.replace(/app\.asar$/, "app.asar.unpacked"), "copilot-runtime")];
  try { folders.push(join(dirname(createRequire(import.meta.url).resolve(`@microsoft/copilot-sdk-${system}/package.json`)), "prebuilds", system)); }
  catch { /* npm hasn't installed it, or GitHub doesn't make one for this system */ }
  return folders.map((folder) => join(folder, program)).find((path) => existsSync(path));
}

/** All that the runtime is told about this computer: how to reach the internet from it. It would use a GitHub token it found in place of the student's own sign-in. */
const NETWORK = /^(https?|all|no)_proxy$|^ssl_cert_(file|dir)$|^node_extra_ca_certs$/i;

/** The runtime, and the one folder it may use. Everything it keeps is in there, including the sign-in. */
export class Runtime {
  private client: CopilotClient | undefined;
  /** So that nothing starts in the folder while it is being deleted. */
  private readonly inTurn = oneAtATime();
  /** Where conversations take place. It stays empty. */
  private readonly work: string;
  constructor(private readonly home: string, private readonly env: NodeJS.ProcessEnv) { this.work = join(home, "work"); }

  /** The running program. It is started when it's first needed, and again if it has stopped by itself. */
  use(): Promise<CopilotClient> {
    return this.inTurn(async () => {
      try {
        this.client ??= await this.prepare();
        await this.client.start();
        return this.client;
      } catch { throw new SnowError("GitHub's Copilot program didn't start. Close Snow Study, open it again and try once more.", "unavailable"); }
    });
  }

  /** Has one conversation, then deletes it, because the runtime writes conversations to disk. */
  async converse<T>(options: CreateSessionOptions, talk: (session: CopilotSession) => Promise<T>): Promise<T> {
    const client = await this.use();
    const session = await client.createSession({ ...options, workingDirectory: this.work });
    try { return await talk(session); }
    finally {
      // Asking a program that was stopped in the meantime would start it again.
      if (client === this.client) await client.deleteSession(session.sessionId).catch(() => undefined);
    }
  }

  stop(): Promise<void> { return this.inTurn(() => this.end()); }

  /** Stops it and deletes everything it kept. */
  clear(): Promise<void> {
    return this.inTurn(async () => {
      await this.end();
      // Windows can hold on to a file for a moment after the program that used it has ended.
      await rm(this.home, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    });
  }

  private async end(): Promise<void> {
    const client = this.client;
    this.client = undefined;
    await client?.stop().catch(() => undefined);
  }

  private async prepare(): Promise<CopilotClient> {
    const path = findRuntime(), { home, work } = this;
    if (!path) throw new Error("There is no runtime.");
    // Snow Study deletes conversations, but not if it stopped in the middle of one.
    await rm(join(home, "session-state"), { recursive: true, force: true });
    await mkdir(work, { recursive: true, mode: 0o700 });
    // The SDK keeps the runtime away from the computer's password store, and the runtime then asks before it saves a sign-in in a file. This is the answer.
    await writeFile(join(home, "settings.json"), JSON.stringify({ storeTokenPlaintext: true }));
    const network = Object.fromEntries(Object.entries(this.env).filter(([name]) => NETWORK.test(name)));
    return new CopilotClient({
      mode: "empty", observability: { logLevel: "none" },
      runtime: RuntimeConnection.forSpawnedStdio({
        path, baseDirectory: home, workingDirectory: work,
        env: {
          ...network, HOME: home, USERPROFILE: home, APPDATA: home, LOCALAPPDATA: home, COPILOT_CACHE_HOME: join(home, "cache"),
          // It would find GitHub's other program on the path, and use whoever is signed in there.
          PATH: "",
          COPILOT_TELEMETRY_DISABLED: "true", COPILOT_GITHUB_TELEMETRY_DISABLED: "true",
        },
      }),
    });
  }
}
