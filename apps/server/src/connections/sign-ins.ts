import type { SnowError } from "@snow/shared";

/** A sign-in that is waiting for the student to finish in their browser. */
export interface SignIn {
  /** The page to open. */
  readonly url: string;
  /** Settles when it's over. It rejects with a `SnowError` that says why nothing was connected. */
  readonly finished: Promise<void>;
  /** Gives up, and makes `finished` reject with this reason. */
  cancel(why: string): void;
}

/** Keeps one sign-in going at a time. */
export class SignIns {
  /** What to say about the last one, if there is anything to say. */
  note: string | undefined;
  private current: Promise<SignIn> | undefined;
  private timer: NodeJS.Timeout | undefined;

  constructor(private readonly begin: () => Promise<SignIn>, private readonly waitMs: number) {}

  get waiting(): boolean { return this.current !== undefined; }

  /** Gives the page to open. A second press gives the same page and the full time again, so it doesn't matter which of the two the student finishes. */
  async open(): Promise<{ url: string }> {
    if (this.current) {
      const { url } = await this.current;
      this.timer?.refresh();
      return { url };
    }
    this.note = undefined;
    this.current = this.begin();
    try {
      const signIn = await this.current;
      this.timer = setTimeout(() => signIn.cancel("The sign-in wasn't finished in time. Try again when you're ready."), this.waitMs);
      signIn.finished.catch((why: SnowError) => { this.note = why.message; }).finally(() => { clearTimeout(this.timer); this.current = undefined; });
      return { url: signIn.url };
    } catch (error) {
      this.current = undefined;
      throw error;
    }
  }

  /** Ends the one that is waiting. Used when the student cancels, and when Snow Study closes. */
  async stop(): Promise<void> {
    const signIn = await this.current?.catch(() => undefined);
    signIn?.cancel("The sign-in was cancelled, so nothing was connected.");
    await signIn?.finished.catch(() => undefined);
  }
}
