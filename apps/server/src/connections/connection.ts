import type { ConnectionInfo } from "@snow/shared";
import type { AiProvider } from "@snow/core";

/** One way of reaching an AI. To add one, write a file here that returns this and list it in `index.ts`. */
export interface Connection {
  readonly id: string;
  /** Called whenever the page of AIs is open, so it must be quick and must not throw. */
  info(): Promise<ConnectionInfo>;
  /** Saves a key, or starts a sign-in and returns the page to open. */
  connect(key?: string): Promise<{ url?: string }>;
  /** Forgets the key or sign-in on this computer. */
  disconnect(): Promise<void>;
  open(model?: string): Promise<AiProvider>;
  /** Only for one with credits: the page to pay for a pack, and the code that the credits belong to. */
  buy?(pack: string): Promise<{ url: string }>;
  creditsCode?(): Promise<{ code: string }>;
  /** Stops anything left running, such as another program or a waiting sign-in. Called when Snow Study closes. */
  close?(): Promise<void>;
}

/** Small private values such as keys and tokens. They stay in one file only this user can read, and are never logged or sent to the screens. */
export interface Secrets {
  get(name: string): Promise<string | undefined>;
  /** Saved for good by the time it returns. `undefined` forgets the value. */
  set(name: string, value: string | undefined): Promise<void>;
}
