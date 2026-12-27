import { setTimeout as sleep } from "node:timers/promises";
import { SnowError, type ErrorKind } from "@snow/shared";
import { z } from "zod";
import type { Company } from "./companies.ts";

/** Why a request failed. */
export class ApiError extends SnowError {
  /** `aboutThinking`: the model doesn't let the effort be chosen. */
  constructor(message: string, kind: ErrorKind, readonly aboutThinking = false) { super(message, kind); }
}

const Problem = z.object({ code: z.unknown(), type: z.unknown(), message: z.unknown() }).partial();
/** Google puts the error in a list. */
const Failure = z.union([z.object({ error: Problem }), z.tuple([z.object({ error: Problem })]).transform(([first]) => first)]);

/** Puts what went wrong in words for the student. The company's own message is only searched and never shown, because it can quote the key or the material. */
export function toError({ name, billing, free }: Company, reply: unknown, status = 0): ApiError {
  const { code, type, message } = Failure.safeParse(reply).data?.error ?? {};
  const said = [code, type, message].filter((part) => typeof part === "string").join(" ");
  // An error in the middle of a reply comes without a status of its own.
  const at = status || (typeof code === "number" ? code : 0);
  const [words, kind]: [string, ErrorKind] =
    at === 401 || (at < 404 && /api.?key/i.test(said)) ? [`${name} didn't accept your key or sign-in. Set it up again on the Your AI page.`, "auth"]
    : at === 402 || /insufficient_quota|exceeded_current_quota|insufficient balance/i.test(said) ? [`Your ${name} account has run out of credit. Add some at ${billing}${free ? " or choose the free models on the Your AI page" : ""}, then try again.`, "limit"]
    : at === 429 && /per-day/.test(said) ? [`You've used all of today's free requests with ${name}. You get new ones at midnight UTC.`, "limit"]
    : at === 429 ? [`You've reached the limit of your ${name} account for now. Wait a few minutes, then try again. If it keeps happening, look at your limits at ${billing}.`, "limit"]
    : at === 403 ? [`${name} doesn't let this account do that. Look at your account at ${billing} or choose another model on the Your AI page.`, "auth"]
    : at === 404 && /data policy/i.test(said) ? [`${name}'s free models may learn from what you send and your account doesn't allow that yet. Allow it at openrouter.ai/settings/privacy or choose another model on the Your AI page.`, "missing"]
    : at === 404 ? [`Your ${name} account can't use this model. Choose another on the Your AI page.`, "missing"]
    : at === 413 || (at === 400 && /context|too long|too many tokens|token count|input length/i.test(said)) ? ["There is too much material for this model to read at once. Choose another model on the Your AI page or split the topic in two.", "invalid"]
    : at === 400 && /content_filter/.test(said) ? [`${name} declined to answer this.`, "refused"]
    : at >= 400 && at < 500 && at !== 408 ? [`${name} couldn't use that request. Choose another model on the Your AI page or try again.`, "invalid"]
    : [`${name} isn't answering properly right now. Try again in a few minutes.`, "unavailable"];
  return new ApiError(words, kind, at === 400 && /reasoning|effort|thinking/i.test(said));
}

/** Answers that often pass by themselves. A small account may only ask a few times a minute. */
const PASSING = [429, 500, 502, 503, 504];
const LONGEST_WAIT_MS = 60_000;

export interface ApiOptions {
  company: Company;
  key: string;
  /** How long to wait before each new try after a fault that may pass. */
  retryMs: readonly number[];
  fetch: typeof fetch;
}

/** Calls a company's API with the student's own key. */
export class ChatApi {
  constructor(private readonly options: ApiOptions) {}
  get company(): Company { return this.options.company; }

  /** A POST when there is a `body`. */
  async call(path: string, body?: object): Promise<Response> {
    const { company, key, fetch } = this.options, waits = [...this.options.retryMs];
    while (true) {
      const response = await fetch(company.api + path, {
        headers: { authorization: `Bearer ${key}`, ...(body ? { "content-type": "application/json" } : {}) }, redirect: "error",
        ...(body ? { method: "POST", body: JSON.stringify(body) } : {}),
      }).catch(() => { throw this.lost(); });
      if (response.ok) return response;
      const error = toError(company, await response.json().catch(() => undefined), response.status);
      const wait = waits.shift(), asked = Number(response.headers.get("retry-after")) * 1000;
      // Waiting doesn't bring credit back, nor today's requests.
      if (wait === undefined || !PASSING.includes(response.status) || /credit|midnight/.test(error.message) || asked > LONGEST_WAIT_MS) throw error;
      await sleep(Math.max(wait, asked || 0));
    }
  }
  readonly lost = () => new SnowError(`${this.company.name} can't be reached. Check your internet connection, then try again.`, "unavailable");
}
