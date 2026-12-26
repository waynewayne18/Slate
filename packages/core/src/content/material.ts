import type { Doubt } from "@slate/shared";
import type { AiProvider } from "../ports.ts";
import type { TopicStore } from "../storage/topic-store.ts";
import * as prompts from "./prompts.ts";
import { DoubtReply } from "./schemas.ts";

/** Enough of the material to tell a subject by. All of a book would only take longer. */
const LETTERS_TO_TELL_BY = 8000, MOST_GUESSES = 3;

/** What a request about a topic is given to read: the material of all its sources or `only` some, and what the student says it is for. */
export async function readMaterial(store: TopicStore, topic: string, only?: ReadonlySet<string>): Promise<string> {
  const [about, text] = await Promise.all([store.topic(topic), store.material(topic, only)]);
  return prompts.asMaterial(text, about?.purpose);
}

/** What the AI needs to know about material that was added since the last build. Once the student has said what the topic is for, it isn't asked again. */
export async function findDoubt(ai: AiProvider, store: TopicStore, topic: string): Promise<Doubt | null> {
  const [about, sources, { sourceIds, categories }] = await Promise.all([store.topic(topic), store.sources(topic), store.outline(topic)]);
  const added = new Set(sources.map((s) => s.id).filter((id) => !sourceIds.includes(id)));
  if (!about || about.purpose || !added.size) return null;
  const material = prompts.asMaterial(await store.material(topic, added, Math.ceil(LETTERS_TO_TELL_BY / added.size)));
  const { unsure, question, guesses } = await ai.generate({ ...prompts.doubt(about.name, categories), material, schema: DoubtReply, effort: "low" });
  return unsure && question.trim() ? { question: question.trim(), guesses: guesses.map((g) => g.trim()).filter(Boolean).slice(0, MOST_GUESSES) } : null;
}
