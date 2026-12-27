import { z } from "zod";
import type { ChatApi } from "./api.ts";

const Reply = z.object({ data: z.object({ is_free_tier: z.boolean(), free_model_daily_requests: z.object({ limit: z.number(), remaining: z.number() }).nullish().catch(undefined) }) });
const LASTS_MS = 20_000;

export interface Left {
  /** The student has never bought credit, so only the free models answer them. */
  free: boolean;
  /** Requests to the free models today. */
  today?: { limit: number; remaining: number } | undefined;
}

/** What an OpenRouter account may still ask: https://openrouter.ai/docs/api/api-reference/api-keys/get-current-api-key */
export class Allowance {
  private known: { left: Promise<Left | undefined>; at: number } | undefined;

  /** Nothing if OpenRouter doesn't say. The app works without it. */
  current(api: ChatApi): Promise<Left | undefined> {
    if (!this.known || Date.now() - this.known.at > LASTS_MS) this.known = { left: this.load(api).catch(() => undefined), at: Date.now() };
    return this.known.left;
  }
  forget(): void { this.known = undefined; }

  private async load(api: ChatApi): Promise<Left> {
    const { data } = Reply.parse(await (await api.call("/key")).json());
    return { free: data.is_free_tier, today: data.free_model_daily_requests ?? undefined };
  }
}
