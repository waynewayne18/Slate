import { SnowError, type ConnectionInfo } from "@snow/shared";
import { z } from "zod";
import type { Connection, Secrets } from "../connection.ts";
import { SignIns, type SignIn } from "../sign-ins.ts";
import { within } from "../within.ts";
import { ChatGptAccount, signInAgain } from "./account.ts";
import { ChatGptApi } from "./api.ts";
import { OPENAI, type OpenAi } from "./oauth.ts";
import { ChatGptProvider } from "./provider.ts";
import { startSignIn } from "./sign-in.ts";

/** OpenAI lists the models an account may use, best first, and says which of them are for choosing. */
const Models = z.object({ models: z.array(z.object({ slug: z.string(), display_name: z.string(), visibility: z.string() })) })
  .transform(({ models }) => models.filter((m) => m.visibility === "list").map((m) => ({ id: m.slug, name: m.display_name })));
const MODELS_LAST_MS = 10 * 60_000;
/** The app asks for `info` often, so a slow answer about models mustn't hold it up. */
const MODELS_WAIT_MS = 3_000;

export interface ChatGptOptions {
  secrets: Secrets;
  /** The rest is for tests. */
  openAi?: OpenAi;
  waitMs?: number;
  retryMs?: readonly number[];
}

/**
 * The student's own ChatGPT plan. OpenAI lets an open-source app that runs on the student's computer share it:
 * https://developers.openai.com/siwc/token-sharing-open-source
 */
export function chatGptConnection({ secrets, openAi = OPENAI, waitMs = 10 * 60_000, retryMs = [1_000, 4_000] }: ChatGptOptions): Connection {
  const account = new ChatGptAccount(secrets, openAi);
  const api = new ChatGptApi(account, openAi, retryMs);
  let models: { list: ConnectionInfo["models"]; until: number } = { list: [], until: 0 };
  let loading: Promise<void> | undefined;

  const loadModels = async () => { models = { list: Models.parse(await (await api.call("/models")).json()), until: Date.now() + MODELS_LAST_MS }; };
  const currentModels = async () => {
    if (Date.now() > models.until) loading ??= loadModels().finally(() => { loading = undefined; });
    // An older list will do while a new one is on its way.
    if (!models.list.length) await loading;
    else loading?.catch(() => { /* tried again next time */ });
    return models.list;
  };

  const signIns = new SignIns(async (): Promise<SignIn> => {
    const known = await account.saved();
    const signIn = await startSignIn({
      openAi, hostId: await account.hostId(), ...(known ? { known } : {}),
      save: async (saved) => { await account.save(saved); models = { list: [], until: 0 }; },
    });
    if (!known || known.tokens) return signIn;
    // OpenAI may have dropped an old registration, which would fail every time, so after a failure the next try asks for a new one.
    return { ...signIn, finished: signIn.finished.catch(async (why) => { await account.forget().catch(() => undefined); throw why; }) };
  }, waitMs);

  return {
    id: "chatgpt",
    info: async () => {
      const saved = await account.saved().catch(() => undefined);
      const ready = Boolean(saved?.tokens);
      return {
        id: "chatgpt", name: "ChatGPT", setup: "sign-in", ready, waiting: signIns.waiting,
        about: "Uses your ChatGPT Plus or Pro plan. What Snow Study asks counts towards your plan's limits and Snow Study can't see your ChatGPT conversations. Snow Study isn't made or endorsed by OpenAI.",
        plan: { name: "ChatGPT plan", usageUrl: "https://chatgpt.com/settings/usage" },
        detail: signIns.waiting ? "Finish signing in on the page that opened in your browser."
          : ready ? `Signed in${saved?.email ? ` as ${saved.email}` : ""}`
          : signIns.note ?? (saved ? "ChatGPT ended your sign-in. Sign in again to carry on." : "Not signed in"),
        models: ready ? (await within(MODELS_WAIT_MS, currentModels())) ?? [] : [],
      };
    },
    connect: () => signIns.open(),
    disconnect: async () => {
      await signIns.stop();
      const told = await account.forget();
      signIns.note = told ? undefined : "Signed out on this computer but ChatGPT couldn't be told. To finish, disconnect Snow Study in ChatGPT's settings.";
    },
    open: async (model) => {
      if (!(await account.saved())?.tokens) throw signInAgain();
      const id = model ?? (await currentModels())[0]?.id;
      if (!id) throw new SnowError("ChatGPT didn't list any models for your plan. Try again or choose another AI on the Your AI page.", "unavailable");
      return new ChatGptProvider(api, id);
    },
    close: () => signIns.stop(),
  };
}
