import { randomUUID } from "node:crypto";
import { open, rename, rm } from "node:fs/promises";
import { setTimeout as wait } from "node:timers/promises";

const TRIES = 8;
export const isTemp = (name: string) => name.endsWith(".tmp");
export const errorCode = (error: unknown) => (error as NodeJS.ErrnoException).code;

/** Swaps the whole file in one step, so a crash or a power cut leaves the old content or the new, never half of one. Only this user can read it. */
export async function replaceFile(path: string, content: string | Uint8Array): Promise<void> {
  const temp = `${path}.${randomUUID()}.tmp`;
  try {
    const file = await open(temp, "wx", 0o600);
    try { await file.writeFile(content); await file.sync(); } finally { await file.close(); }
    await move(temp, path);
  } catch (error) {
    await rm(temp, { force: true });
    throw error;
  }
}

/** Windows refuses to move something while a virus scanner or another read has it open. That passes in a moment. */
export async function move(from: string, to: string): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try { return await rename(from, to); } catch (error) {
      if (process.platform !== "win32" || attempt === TRIES || !["EPERM", "EACCES", "EBUSY"].includes(errorCode(error) ?? "")) throw error;
      await wait(10 * 2 ** attempt);
    }
  }
}
