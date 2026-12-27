/** Claude forgets after five minutes what it has read. */
const REMEMBERED = 4 * 60_000;
/** Less than this isn't kept at all. */
const WORTH_KEEPING = 2_000;

/**
 * Claude charges far less for a beginning that it has just read, but only once the first reply to it has begun.
 * So of several requests that begin alike, the first goes ahead and the others wait until then.
 */
export class HeadStart {
  private readonly read = new Map<string, { begun: Promise<void>; at: number }>();
  constructor(private readonly now = () => Date.now()) {}

  /** `ask` calls `begun` as soon as its reply starts. If that never happens, the others go when it ends. */
  async run<T>(beginning: string, ask: (begun: () => void) => Promise<T>): Promise<T> {
    if (beginning.length < WORTH_KEEPING) return ask(() => {});
    const first = this.read.get(beginning);
    if (first && this.now() - first.at < REMEMBERED) {
      await first.begun;
      first.at = this.now();
      return ask(() => {});
    }
    const { promise, resolve } = Promise.withResolvers<void>();
    for (const [old, { at }] of this.read) if (this.now() - at >= REMEMBERED) this.read.delete(old);
    this.read.set(beginning, { begun: promise, at: this.now() });
    try { return await ask(resolve); } finally { resolve(); }
  }
}
