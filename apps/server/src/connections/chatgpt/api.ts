import { setTimeout as sleep } from "node:timers/promises";
import { SnowError, type ErrorKind } from "@snow/shared";
import { z } from "zod";
import type { ChatGptAccount } from "./account.ts";
import type { OpenAi } from "./oauth.ts";

/** Why a request failed. The codes are listed at https://developers.openai.com/siwc/token-sharing-open-source/errors-and-recovery */
export class ChatGptError extends SnowError {
  /** `param` names the part of the request that was refused. */
  constructor(message: string, kind: ErrorKind, readonly param?: string) { super(message, kind); }
}
const Problem = z.object({ code: z.string().nullish(), param: z.string().nullish() });

const BUSY: [string, ErrorKind] = ["ChatGPT can't check your plan just now. Try again in a few minutes.", "unavailable"];
const KNOWN: Record<string, [string, ErrorKind]> = {
  subscription_sharing_usage_limit_exceeded: ["Usage limit reached. Review your plan or this app's limit in ChatGPT settings.", "limit"],
  subscription_sharing_usage_unavailable: BUSY,
  subscription_sharing_user_unavailable: BUSY,
  subscription_sharing_user_not_eligible: ["This ChatGPT account can't use its plan in other apps. ChatGPT allows it with Plus and Pro. Choose another AI on the Your AI page.", "auth"],
  subscription_sharing_unsupported_capability: ["Your ChatGPT plan or this model can't do that. Choose another model on the Your AI page.", "refused"],
  context_length_exceeded: ["There is too much material for this model to read at once. Choose another model on the Your AI page or split the topic in two.", "invalid"],
  model_not_found: ["That model isn't on your ChatGPT plan any more. Choose another on the Your AI page.", "missing"],
};

/** Turns OpenAI's answer into words for the student. OpenAI's own message is left out, because it could quote something private. */
export function toError(problem: unknown, status = 0): ChatGptError {
  const { code, param } = Problem.safeParse(problem).data ?? {};
  const [message, kind] = KNOWN[code ?? ""] ?? (
    status === 401 ? ["ChatGPT didn't accept your sign-in. On the Your AI page, sign out of ChatGPT and sign in again.", "auth"] as const
    : status === 403 ? ["ChatGPT doesn't let this account use its plan here, perhaps because of the country you're in or your workspace's rules. Choose another AI on the Your AI page.", "auth"] as const
    : status === 429 || code === "rate_limit_exceeded" ? ["ChatGPT is getting too many requests at once. Wait a minute, then try again.", "limit"] as const
    : status === 400 ? ["ChatGPT couldn't use that request. Choose another model on the Your AI page or try again.", "invalid"] as const
    : ["ChatGPT isn't answering properly right now. Try again in a few minutes.", "unavailable"] as const);
  return new ChatGptError(message, kind, param ?? undefined);
}
export const lostConnection = () => new SnowError("The connection to ChatGPT was lost. Check your internet connection and try again.", "unavailable");

/** Calls OpenAI's API with the student's own sign-in. */
export class ChatGptApi {
  /** `retryMs`: how long to wait before each new try when OpenAI is briefly unavailable. */
  constructor(private readonly account: ChatGptAccount, private readonly openAi: OpenAi, private readonly retryMs: readonly number[]) {}

  /** A POST when there is a `body`. */
  async call(path: string, body?: object): Promise<Response> {
    let token = await this.account.token(), renewed = false;
    const waits = [...this.retryMs];
    while (true) {
      const response = await fetch(this.openAi.api + path, {
        headers: { authorization: `Bearer ${token}`, ...(body ? { "content-type": "application/json" } : {}) }, redirect: "error",
        ...(body ? { method: "POST", body: JSON.stringify(body) } : {}),
      }).catch(() => { throw lostConnection(); });
      if (response.ok) return response;
      const reply = await response.json().catch(() => undefined) as { error?: unknown } | undefined;
      if (response.status === 401 && !renewed) {
        renewed = true;
        token = await this.account.renew(token);
      } else if (response.status === 503 && waits.length) {
        await sleep(waits.shift());
      } else throw toError(reply?.error, response.status);
    }
  }
}
