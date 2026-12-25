import type { Secrets } from "../src/connections/connection.ts";

/** Stands in for secrets.json in tests. */
export class MemorySecrets implements Secrets {
  readonly values = new Map<string, string>();
  async get(name: string) { return this.values.get(name); }
  async set(name: string, value: string | undefined) { if (value === undefined) this.values.delete(name); else this.values.set(name, value); }
}
