import type { ConnectionInfo } from "@slate/shared";
import { z } from "zod";
import type { ChatApi } from "./api.ts";
import type { Company } from "./companies.ts";

type Models = ConnectionInfo["models"];
const Listed = z.object({ data: z.array(z.object({ id: z.string(), name: z.string().optional() })) });
const LASTS_MS = 10 * 60_000;

/** The models a student can choose from, best to start with first. The company is asked now and then, so new ones appear by themselves. */
export class ModelList {
  private known: { models: Models; until: number } = { models: [], until: 0 };
  private loading: Promise<void> | undefined;

  async current(api: ChatApi): Promise<Models> {
    if (Date.now() > this.known.until) this.loading ??= this.load(api).finally(() => { this.loading = undefined; });
    // An older list will do while a new one is on its way.
    if (!this.known.models.length) await this.loading;
    else this.loading?.catch(() => { /* tried again next time */ });
    return this.known.models;
  }
  /** Asks the company, which also shows whether the key works. */
  async load(api: ChatApi): Promise<void> {
    const reply = Listed.safeParse(await (await api.call(api.company.list)).json().catch(() => undefined));
    if (!reply.success) throw api.lost();
    this.known = { models: toChoose(api.company, reply.data.data), until: Date.now() + LASTS_MS };
  }
  forget(): void { this.known = { models: [], until: 0 }; }
}

function toChoose({ writes, first, always = [] }: Company, listed: z.infer<typeof Listed>["data"]): Models {
  const models = listed.map(({ id, name }) => ({ id: id.replace(/^models\//, ""), name })).filter(({ id }) => writes.test(id) && !always.some((own) => own.id === id)).map(({ id, name }) => ({ id, name: name ?? toName(id) }));
  const place = (id: string) => (first.includes(id) ? first.indexOf(id) : first.length);
  // Newer models have higher numbers in their names.
  const sorted = models.sort((a, b) => place(a.id) - place(b.id) || (a.id.includes("/") ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name, "en", { numeric: true })));
  return [...sorted.slice(0, 1), ...always, ...sorted.slice(1)];
}

const SPELLING: Record<string, string> = { gpt: "GPT", deepseek: "DeepSeek" };
/** "gemini-3.8-flash" becomes "Gemini 3.8 Flash". */
const toName = (id: string) => id.split("-").map((word) => SPELLING[word] ?? word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
