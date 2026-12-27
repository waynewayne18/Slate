import type { AiProvider, Connections } from "@snow/core";
import { SnowError, type ConnectionInfo } from "@snow/shared";

/** The pretend AI, listed last so that the app can say what is marking the answers. */
export const PREVIEW = "preview";
/** What the app says about each AI before anyone signs in. A test compares this with the app's own words. */
export const signedOut: ConnectionInfo[] = [
  {
    id: "chatgpt", name: "ChatGPT", setup: "sign-in", ready: false, waiting: false, detail: "Not signed in", models: [],
    about: "Uses your ChatGPT Plus or Pro plan. What Snow Study asks counts towards your plan's limits and Snow Study can't see your ChatGPT conversations. Snow Study isn't made or endorsed by OpenAI.",
    plan: { name: "ChatGPT plan", usageUrl: "https://chatgpt.com/settings/usage" },
  },
  {
    id: "openrouter", name: "OpenRouter", setup: "sign-in", ready: false, waiting: false, detail: "Not signed in", models: [],
    about: "One account for the models of many companies, such as Gemini, Kimi, Grok and GLM. The free ones may learn from what you send. For the paid ones you add credit at OpenRouter, then pick one here. Snow Study isn't made or endorsed by OpenRouter.",
    free: {
      gives: "50 requests a day without adding credit. Preparing a topic can take most of them and each written answer takes one.",
      steps: [{ label: "Make an OpenRouter account", url: "https://openrouter.ai/sign-up" }],
    },
    help: { label: "See the models and prices", url: "https://openrouter.ai/models" },
  },
  {
    id: "copilot", name: "GitHub Copilot", setup: "sign-in", ready: false, waiting: false, detail: "Not signed in", models: [],
    about: "Uses your GitHub Copilot plan, including the free ones. What Snow Study asks counts towards your monthly allowance, which is small on the free plans and GitHub may train AI on it unless you turn that off in your Copilot settings. GitHub's page asks you to let in GitHub Copilot CLI, the program Snow Study uses, with wide access to your account. Snow Study uses it only for Copilot and keeps the sign-in on this computer. Snow Study isn't made or endorsed by GitHub.",
    plan: { name: "GitHub Copilot plan", usageUrl: "https://github.com/settings/copilot" },
    free: {
      gives: "A small allowance each month. Students can get GitHub's student plan for free as well.",
      steps: [{ label: "Make a GitHub account", url: "https://github.com/signup" }, { label: "Turn on Copilot Free", url: "https://github.com/copilot" }],
    },
    help: { label: "Get Copilot free as a student", url: "https://docs.github.com/en/copilot/how-tos/copilot-on-github/set-up-copilot/enable-copilot/set-up-for-students" },
  },
  {
    id: "claude-api", name: "Claude", setup: "key", ready: false, detail: "Paste a key here.",
    about: "Pay Anthropic for what you use, with a key of your own.",
    help: { label: "Create a key", url: "https://platform.claude.com/settings/keys" },
    models: [{ id: "claude-opus-5-6", name: "Claude Opus 5.6" }, { id: "claude-sonnet-5-6", name: "Claude Sonnet 5.6" }, { id: "claude-haiku-5-5", name: "Claude Haiku 5.5 (uses the least)" }],
  },
  {
    id: "gemini", name: "Gemini", setup: "key", ready: false, detail: "Paste a key here.", models: [],
    about: "Pay Google for what you use, with a key of your own. Google doesn't let other apps use a Gemini plan such as AI Pro. It wants you to be 18 or over and to turn on billing for the key if you're in the UK, the EEA or Switzerland.",
    help: { label: "Create a key", url: "https://aistudio.google.com/apikey" },
  },
  {
    id: "kimi", name: "Kimi", setup: "key", ready: false, detail: "Paste a key here.", models: [],
    about: "Pay Moonshot AI for what you use, with a key of your own. A Kimi membership doesn't work here because it only covers Kimi's own apps and coding tools.",
    help: { label: "Create a key", url: "https://platform.kimi.ai/console/api-keys" },
  },
  {
    id: "openai", name: "OpenAI", setup: "key", ready: false, detail: "Paste a key here.", models: [],
    about: "Pay OpenAI for what you use, with a key of your own. A ChatGPT plan doesn't cover this. If you have Plus or Pro, continue with ChatGPT above.",
    help: { label: "Create a key", url: "https://platform.openai.com/api-keys" },
  },
  {
    id: "deepseek", name: "DeepSeek", setup: "key", ready: false, detail: "Paste a key here.", models: [],
    about: "Pay DeepSeek for what you use, with a key of your own.",
    help: { label: "Create a key", url: "https://platform.deepseek.com/api_keys" },
  },
];
const pretend: ConnectionInfo = { id: PREVIEW, name: "Preview", setup: "installed", ready: true, detail: "Marks by matching words. No AI is used.", models: [], about: "Stands in for your AI while you look around." };

/** The AIs as the app shows them to someone who hasn't connected anything yet. */
export const previewConnections = (ai: AiProvider): Connections => ({
  list: async () => [...signedOut, pretend],
  connect: async () => { throw new SnowError("Connecting works in the app. The preview can't reach any AI, so nothing you type here is sent anywhere.", "unavailable"); },
  disconnect: async () => { throw new SnowError("The preview always uses this one.", "unavailable"); },
  buy: async () => { throw new SnowError("Nothing can be bought in the preview.", "unavailable"); },
  creditsCode: async () => { throw new SnowError("There are no credits in the preview.", "unavailable"); },
  open: async () => ai,
});
