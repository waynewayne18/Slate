import { setTimeout as sleep } from "node:timers/promises";

/** What a promise gives, or nothing if it fails or takes too long. It is for screens, which can't wait. */
export const within = <T>(ms: number, work: Promise<T>): Promise<T | undefined> =>
  Promise.race([work, sleep(ms, undefined, { ref: false })]).catch(() => undefined);
