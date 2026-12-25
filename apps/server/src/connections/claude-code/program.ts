import { execFile } from "node:child_process";
import { access, constants, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { delimiter, isAbsolute, join } from "node:path";
import { z } from "zod";

const name = process.platform === "win32" ? "claude.exe" : "claude";

/** Where Claude Code is on this computer. An app opened from the Finder gets a short PATH, so the usual places are looked in too. */
export async function findClaude(): Promise<string | undefined> {
  const folders = [...(process.env.PATH ?? "").split(delimiter), join(homedir(), ".local", "bin"), "/opt/homebrew/bin", "/usr/local/bin"];
  for (const folder of folders.filter(isAbsolute)) {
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

/** Asks the program itself, so Slate never looks at the sign-in. */
export const signInStatus = (program: string) => new Promise<SignIn>((resolve) => {
  // It exits with 1 when nobody is signed in, and prints its answer all the same.
  execFile(program, ["auth", "status"], { env: environment(), timeout: 15_000, windowsHide: true }, (_error, printed) => {
    try { resolve(SignIn.parse(JSON.parse(printed))); } catch { resolve({ loggedIn: false, authMethod: "none" }); }
  });
});
