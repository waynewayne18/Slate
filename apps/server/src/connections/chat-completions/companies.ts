import type { AiRequest } from "@snow/core";
import type { ConnectionInfo } from "@snow/shared";

type Effort = NonNullable<AiRequest["effort"]>;

/** An AI company whose API takes the "chat completions" requests that OpenAI began and most others follow. */
export interface Company {
  /** What Settings calls it. */
  name: string;
  /** The address of the API, up to the part that every request shares. */
  api: string;
  about: string;
  /** Where the student makes a key. */
  help: NonNullable<ConnectionInfo["help"]>;
  /** For a company that has models which cost nothing. */
  free?: NonNullable<ConnectionInfo["free"]>;
  /** Always there to choose, whatever its list says. */
  always?: ConnectionInfo["models"];
  /** Where the student adds credit. */
  billing: string;
  /** The part of its list that holds the models to choose from. */
  list: string;
  /** Which of the listed models can write and mark. The lists also hold models for speech, pictures and search. */
  writes: RegExp;
  /** The best ones to start with. The first that is on the list is used until the student picks another. */
  first: readonly string[];
  /** The part of a request that says how hard the model should think. */
  thinking(effort: Effort): object;
}

const standard = (effort: Effort) => ({ reasoning_effort: effort });
/** For the companies whose models know "low", "high" and "max" only. */
const lowOrHigh = (effort: Effort) => ({ reasoning_effort: effort === "low" ? "low" : "high" });

/** The companies a student can have a key with, by connection id, in the order Settings shows them. */
export const companies: Record<string, Company> = {
  // https://ai.google.dev/gemini-api/docs/openai. Its terms: https://ai.google.dev/gemini-api/terms
  gemini: {
    name: "Gemini", api: "https://generativelanguage.googleapis.com/v1beta/openai", billing: "aistudio.google.com",
    about: "Pay Google for what you use, with a key of your own. Google doesn't let other apps use a Gemini plan such as AI Pro. It wants you to be 18 or over and to turn on billing for the key if you're in the UK, the EEA or Switzerland.",
    help: { label: "Create a key", url: "https://aistudio.google.com/apikey" },
    list: "/models", writes: /^gemini-\d(?!.*(image|tts|audio|live|embedding|computer|robotics|transcribe|omni))/, first: ["gemini-4-hydrogen", "gemini-3.8-flash"], thinking: standard,
  },
  // https://platform.kimi.ai/docs/api/chat
  kimi: {
    name: "Kimi", api: "https://api.moonshot.ai/v1", billing: "platform.kimi.ai",
    about: "Pay Moonshot AI for what you use, with a key of your own. A Kimi membership doesn't work here because it only covers Kimi's own apps and coding tools.",
    help: { label: "Create a key", url: "https://platform.kimi.ai/console/api-keys" },
    list: "/models", writes: /^kimi-k\d(?!.*code)/, first: ["kimi-k3.1-pro"], thinking: lowOrHigh,
  },
  // https://developers.openai.com/api/docs/models. The "pro" models don't take this kind of request.
  openai: {
    name: "OpenAI", api: "https://api.openai.com/v1", billing: "platform.openai.com",
    about: "Pay OpenAI for what you use, with a key of your own. A ChatGPT plan doesn't cover this. If you have Plus or Pro, continue with ChatGPT above.",
    help: { label: "Create a key", url: "https://platform.openai.com/api-keys" },
    list: "/models", writes: /^gpt-([5-9]|\d\d)(?!.*(pro|codex|chat|image|audio|realtime|transcribe|tts|search|live|\d{4}-\d\d-\d\d))/, first: ["gpt-6.2-sol"], thinking: standard,
  },
  // https://api-docs.deepseek.com
  deepseek: {
    name: "DeepSeek", api: "https://api.deepseek.com", billing: "platform.deepseek.com",
    about: "Pay DeepSeek for what you use, with a key of your own.",
    help: { label: "Create a key", url: "https://platform.deepseek.com/api_keys" },
    list: "/models", writes: /^deepseek-/, first: ["deepseek-v4-pro", "deepseek-flash"], thinking: lowOrHigh,
  },
};

/** What OpenRouter calls its own choice among the free models: https://openrouter.ai/docs/guides/routing/routers/free-router */
export const FREE_MODELS = "openrouter/free";
/** Not in the table, because it has a sign-in: https://openrouter.ai/docs/guides/overview/auth/oauth */
export const openRouter: Company = {
  name: "OpenRouter", api: "https://openrouter.ai/api/v1", billing: "openrouter.ai/settings/credits",
  about: "One account for the models of many companies, such as Gemini, Kimi, Grok and GLM. The free ones may learn from what you send. For the paid ones you add credit at OpenRouter, then pick one here. Snow Study isn't made or endorsed by OpenRouter.",
  help: { label: "See the models and prices", url: "https://openrouter.ai/models" },
  // https://openrouter.ai/pricing
  free: {
    gives: "50 requests a day without adding credit. Preparing a topic can take most of them and each written answer takes one.",
    steps: [{ label: "Make an OpenRouter account", url: "https://openrouter.ai/sign-up" }],
  },
  // Free ones are seldom in the part of the list that is asked for.
  always: [{ id: FREE_MODELS, name: "Free models, picked by OpenRouter" }],
  // The whole list has hundreds.
  list: "/models?sort=most-popular&output_modalities=text&limit=80", writes: /./, first: ["~google/gemini-flash-latest", "google/gemini-3.8-flash"], thinking: (effort) => ({ reasoning: { effort } }),
};
