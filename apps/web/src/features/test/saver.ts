import { SlateError } from "@slate/shared";

export type SaveState = "saved" | "saving" | "retrying";
/** After the last key. */
export const PAUSE_MS = 800;
/** Someone who types without a pause is still saved this often. */
export const LONGEST_MS = 5_000;
export const RETRY_MS = 3_000;

interface SaverEvents {
  onState: (state: SaveState) => void;
  onSaved: (questionId: string) => void;
  /** The paper no longer takes answers, so what was waiting is dropped. */
  onRefused: () => void;
}

/**
 * Saves answers a moment after the typing stops. They go one at a time, so an older text can't land on top of a newer one,
 * and what couldn't be sent is tried again until it can.
 */
export class Saver {
  private readonly waiting = new Map<string, string>();
  private timer?: ReturnType<typeof setTimeout>;
  private waitingSince?: number;
  private sending?: Promise<void>;
  constructor(private readonly send: (questionId: string, answer: string) => Promise<void>, private readonly events: SaverEvents) {}

  change(questionId: string, answer: string): void {
    this.waiting.set(questionId, answer);
    this.waitingSince ??= Date.now();
    this.events.onState("saving");
    this.sendIn(Math.min(PAUSE_MS, this.waitingSince + LONGEST_MS - Date.now()));
  }

  /** Sends everything that is waiting. It fails if that isn't possible now, and then keeps trying by itself. */
  flush(): Promise<void> {
    clearTimeout(this.timer);
    return (this.sending ??= this.sendAll().finally(() => { this.sending = undefined; }));
  }

  private sendIn(ms: number): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => { this.flush().catch(() => { /* sendAll has reported it and set the next try */ }); }, Math.max(0, ms));
  }

  private async sendAll(): Promise<void> {
    for (let next; (next = this.waiting.entries().next().value);) {
      const [id, answer] = next;
      try { await this.send(id, answer); } catch (error) {
        this.waitingSince = undefined;
        if (isRefusal(error)) { this.waiting.clear(); this.events.onRefused(); return; }
        this.events.onState("retrying");
        this.sendIn(RETRY_MS);
        throw error;
      }
      // It may have changed again while it was on its way, and then it is still waiting.
      if (this.waiting.get(id) === answer) { this.waiting.delete(id); this.events.onSaved(id); }
    }
    this.waitingSince = undefined;
    this.events.onState("saved");
  }
}

/** Trying again can't help: the time is up, or the paper has been handed in or deleted. */
const isRefusal = (error: unknown) => error instanceof SlateError && (error.kind === "conflict" || error.kind === "missing");
