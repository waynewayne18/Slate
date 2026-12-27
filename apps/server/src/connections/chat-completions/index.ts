import { SnowError, type ConnectionInfo } from "@snow/shared";
import { awaitBrowser } from "../browser-reply.ts";
import type { Connection, Secrets } from "../connection.ts";
import { SignIns } from "../sign-ins.ts";
import { within } from "../within.ts";
import { Allowance } from "./allowance.ts";
import { ChatApi } from "./api.ts";
import { companies, FREE_MODELS, openRouter, type Company } from "./companies.ts";
import { ModelList } from "./models.ts";
import { ChatCompletions } from "./provider.ts";

/** The app asks for `info` often, so a slow answer mustn't hold it up. */
const INFO_WAIT_MS = 3_000;
const KEY = /^[\w.-]{16,}$/;
const OPEN_ROUTER = "openrouter";

export interface ChatCompletionsOptions {
  secrets: Secrets;
  /** The rest is for tests. */
  fetch?: typeof fetch;
  retryMs?: readonly number[];
  waitMs?: number;
}

/** The part that a pasted key and a sign-in have in common: once there is a key, they work the same. */
function account(id: string, company: Company, { secrets, fetch = globalThis.fetch, retryMs = [2_000, 8_000, 25_000] }: ChatCompletionsOptions) {
  const list = new ModelList(), api = (key: string, waits = retryMs) => new ChatApi({ company, key, retryMs: waits, fetch });
  return {
    api,
    key: () => secrets.get(id),
    /** Kept only once the company has accepted it. Someone is waiting for the answer, so it doesn't keep trying. */
    async save(key: string) { list.forget(); await list.load(api(key, [])); await secrets.set(id, key); },
    async forget() { list.forget(); await secrets.set(id, undefined); },
    /** The models, or none if the company doesn't answer soon. */
    models: async (key: string): Promise<ConnectionInfo["models"]> => (await within(INFO_WAIT_MS, list.current(api(key, [])))) ?? [],
    async open(model?: string) {
      const key = await secrets.get(id);
      if (!key) throw new SnowError(`Connect ${company.name} on the Your AI page first.`, "auth");
      const pick = model ?? (await list.current(api(key, [])))[0]?.id;
      if (!pick) throw new SnowError(`${company.name} lists no models that Snow Study can use. Choose another AI on the Your AI page.`, "missing");
      return new ChatCompletions(api(key), pick);
    },
  };
}

/** Reaches a company with a key that the student has pasted. */
function keyConnection(id: string, company: Company, options: ChatCompletionsOptions): Connection {
  const { name, about, help } = company, own = account(id, company, options);
  return {
    id,
    async info() {
      const key = await own.key();
      return { id, name, about, help, setup: "key", ready: Boolean(key), detail: key ? "Your key is saved on this computer." : "Paste a key here.", models: key ? await own.models(key) : [] };
    },
    async connect(pasted = "") {
      const key = pasted.trim();
      if (!KEY.test(key)) throw new SnowError(`That isn't a whole API key. Copy one from ${new URL(help.url).host}, then paste it here.`, "invalid");
      await own.save(key);
      return {};
    },
    disconnect: own.forget,
    open: own.open,
  };
}
export const keyConnections = (options: ChatCompletionsOptions) => Object.entries(companies).map(([id, company]) => keyConnection(id, company, options));

/** OpenRouter gives an app a key for the student's account after a sign-in: https://openrouter.ai/docs/guides/overview/auth/oauth */
export function openRouterConnection(options: ChatCompletionsOptions): Connection {
  const { fetch = globalThis.fetch, waitMs = 10 * 60_000 } = options, { name, about, help, free, api } = openRouter, own = account(OPEN_ROUTER, openRouter, options);
  const allowance = new Allowance(), left = (key: string) => within(INFO_WAIT_MS, allowance.current(own.api(key, [])));
  const signIns = new SignIns(async () => {
    const browser = await awaitBrowser({
      host: "localhost", path: "/callback",
      async finish(reply) {
        const code = reply.get("code");
        if (!code) throw new SnowError("The sign-in was cancelled so nothing was connected.", "auth");
        const response = await fetch(`${api}/auth/keys`, { method: "POST", redirect: "error", headers: { "content-type": "application/json" }, body: JSON.stringify({ code, code_verifier: browser.verifier, code_challenge_method: "S256" }) });
        const { key } = await response.json() as { key?: unknown };
        if (!response.ok || typeof key !== "string") throw new Error("OpenRouter gave no key.");
        browser.stopped.throwIfAborted();
        allowance.forget();
        await own.save(key);
      },
    });
    const query = new URLSearchParams({ callback_url: browser.redirect, code_challenge: browser.challenge, code_challenge_method: "S256", state: browser.state, key_label: "Snow Study" });
    return { url: `${new URL(api).origin}/auth?${query}`, finished: browser.finished, cancel: browser.cancel };
  }, waitMs);
  return {
    id: OPEN_ROUTER,
    async info() {
      const { waiting } = signIns, key = await own.key();
      const [models = [], account] = key ? await Promise.all([own.models(key), left(key)]) : [], today = account?.today;
      return {
        id: OPEN_ROUTER, name, about, help, free, setup: "sign-in", ready: Boolean(key), waiting,
        detail: waiting ? "Finish signing in on the page that opened in your browser."
          : key ? `Signed in.${today ? ` ${Math.max(0, today.remaining)} of ${today.limit} free requests left today.` : ""}` : signIns.note ?? "Not signed in",
        models: account?.free ? freeFirst(models) : models,
      };
    },
    connect: () => signIns.open(),
    async disconnect() {
      await signIns.stop();
      const had = await own.key();
      await own.forget();
      signIns.note = had && "Signed out on this computer. To take back the permission as well, delete Snow Study's key at openrouter.ai/settings/keys.";
    },
    // Someone who hasn't bought any credit starts with what they can use.
    async open(model) {
      const key = model === undefined ? await own.key() : undefined;
      return own.open(model ?? (key && (await left(key))?.free ? FREE_MODELS : undefined));
    },
    close: () => signIns.stop(),
  };
}
const freeFirst = (models: ConnectionInfo["models"]) => [...models].sort((a, b) => Number(b.id === FREE_MODELS) - Number(a.id === FREE_MODELS));
