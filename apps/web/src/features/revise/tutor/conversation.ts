import type { Api, ChatMessage } from "@slate/shared";
import { problemOf, type Problem } from "../../../ui/question/problem.tsx";
import { splitQuote } from "./quote.ts";

/** One question and its reply. */
export interface Exchange { question?: string; reply?: string }
/** The question being answered, with the reply so far, or what the tutor is busy with. */
export interface Pending { question: string; reply: string; status?: string }
export interface Conversation {
  /** Undefined until the chat has loaded. */
  past?: Exchange[] | undefined;
  pending?: Pending | undefined;
  /** What is in the chat box: a passage from the notes, if one was picked, and the student's own words. */
  quote: string;
  draft: string;
  problem?: Problem | undefined;
}
export const newConversation: Conversation = { quote: "", draft: "" };
type Change = (update: (before: Conversation) => Conversation) => void;

/** `before` is what was on screen when the loading started. If a reply was added meanwhile, the screen has the newer copy. */
export async function loadPast(api: Pick<Api, "chat">, topic: string, before: Exchange[] | undefined, change: Change): Promise<void> {
  try {
    const past = toExchanges(await api.chat(topic));
    change((c) => (c.past === before ? { ...c, past } : c));
  } catch (error) { change((c) => ({ ...c, problem: problemOf(error) })); }
}

/** If this fails, the question goes back into the chat box, in front of anything written there since. */
export async function ask(api: Pick<Api, "ask">, topic: string, question: string, change: Change): Promise<void> {
  const progress = (patch: (p: Pending) => Partial<Pending>) => change((c) => (c.pending ? { ...c, pending: { ...c.pending, ...patch(c.pending) } } : c));
  change((c) => ({ ...c, pending: { question, reply: "" }, problem: undefined }));
  try {
    const reply = await api.ask(topic, question, { onText: (chunk) => progress((p) => ({ reply: p.reply + chunk })), onStatus: (status) => progress(() => ({ status })) });
    change((c) => ({ ...c, past: [...(c.past ?? []), { question, reply }], pending: undefined }));
  } catch (error) {
    const { quote, text } = splitQuote(question);
    change((c) => ({ ...c, pending: undefined, problem: problemOf(error), quote: c.quote || quote, draft: [text, c.draft].filter(Boolean).join("\n\n") }));
  }
}

/** Messages are stored one by one. On screen a question belongs with its reply. */
export function toExchanges(messages: readonly ChatMessage[]): Exchange[] {
  const exchanges: Exchange[] = [];
  for (const { role, text } of messages) {
    const last = exchanges.at(-1);
    if (role === "user") exchanges.push({ question: text });
    else if (last && last.reply === undefined) last.reply = text;
    else exchanges.push({ reply: text });
  }
  return exchanges;
}
