import { execFile } from "node:child_process";
import { access, constants, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { delimiter, isAbsolute, join } from "node:path";
import { z } from "zod";

const name = process.platform === "win32" ? "claude.exe" : "claude";

/** Where Claude Code is on this computer. An app opened from the Finder gets a short PATH, so the usual places are looked in too, and then the ones `others` finds. */
export async function findClaude(others: () => Promise<string[]>): Promise<string | undefined> {
  const usual = [...toFolders(process.env.PATH), join(homedir(), ".local", "bin"), "/opt/homebrew/bin", "/usr/local/bin"];
  return (await lookIn(usual)) ?? lookIn(await others());
}

/**
 * The folders that the person's terminal looks in. The start-up files of their shell can add some, and npm may have put Claude Code there.
 * Those files can take a second or two, so ask only once.
 */
export const terminalFolders = (shell = process.env.SHELL) => new Promise<string[]>((resolve) => {
  if (!shell) { resolve([]); return; }
  // Without an end to its input, a question in those files would wait for an answer. An interactive shell ignores the usual signal to stop.
  execFile(shell, ["-ilc", 'echo "PATH=$PATH"'], { timeout: 5_000, killSignal: "SIGKILL" }, (_error, printed) => { resolve(toFolders(/^PATH=(.*)$/m.exec(printed)?.[1])); }).stdin?.end();
});

const toFolders = (path = "") => path.split(delimiter).filter(isAbsolute);
async function lookIn(folders: readonly string[]): Promise<string | undefined> {
  for (const folder of folders) {
    const path = join(folder, name);
    if (await isProgram(path)) return path;
  }
  return undefined;
}

const isProgram = async (path: string) => {
  try { await access(path, constants.X_OK); return (await stat(path)).isFile(); } catch { return false; }
};

/** Left in, these would bill an API key instead of using the plan. */
export function environment(): NodeJS.ProcessEnv {
  const { ANTHROPIC_API_KEY: _key, ANTHROPIC_AUTH_TOKEN: _token, ...rest } = process.env;
  return rest;
}

const SignIn = z.object({ loggedIn: z.boolean(), authMethod: z.string().default("none"), email: z.string().nullish() });
export type SignIn = z.infer<typeof SignIn>;

/** Asks the program itself, so Snow Study never looks at the sign-in. */
export const signInStatus = (program: string) => new Promise<SignIn>((resolve) => {
  // It exits with 1 when nobody is signed in, and prints its answer all the same.
  execFile(program, ["auth", "status"], { env: environment(), timeout: 15_000, windowsHide: true }, (_error, printed) => {
    try { resolve(SignIn.parse(JSON.parse(printed))); } catch { resolve({ loggedIn: false, authMethod: "none" }); }
  });
});
