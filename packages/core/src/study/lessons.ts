import { inUse, type Card, type Question } from "@slate/shared";
import * as prompts from "../content/prompts.ts";
import { LessonsReply } from "../content/schemas.ts";
import { runPool } from "../pool.ts";
import type { GetProvider } from "../ports.ts";
import type { TopicStore } from "../storage/topic-store.ts";

/** Few enough that the student doesn't wait long, because several requests are written side by side. */
const IDEAS_PER_REPLY = 5;
const AT_ONCE = 4;

/** Writes a card for each of these ideas that has none, which teaches what the questions on it ask. Each reply is saved as it comes, so what one session paid for serves the next. */
export async function writeLessons(store: TopicStore, getProvider: GetProvider, topic: string, ideas: readonly string[], questions: readonly Question[]): Promise<void> {
  const taught = new Set(inUse(await store.cards(topic)).map((c) => c.ideaId)), bank = Map.groupBy(questions, (q) => q.ideaId);
  const missing = ideas.flatMap((idea) => (taught.has(idea) ? [] : [bank.get(idea) ?? []])).filter((own) => own.length);
  if (!missing.length) return;
  const ai = await getProvider();
  await runPool(Array.from({ length: Math.ceil(missing.length / IDEAS_PER_REPLY) }, (_, i) => async () => {
    const asked = missing.slice(i * IDEAS_PER_REPLY, (i + 1) * IDEAS_PER_REPLY);
    const { lessons } = await ai.generate({ ...prompts.lessons(asked), schema: LessonsReply });
    const written = asked.flatMap(([first], n) => {
      const lesson = lessons.find((l) => l.idea === n + 1 && l.back.trim());
      return lesson ? [{ category: first!.categoryId, card: { id: crypto.randomUUID(), conceptId: first!.conceptId, ideaId: first!.ideaId, front: lesson.front, back: lesson.back } satisfies Card }] : [];
    });
    for (const [category, own] of Map.groupBy(written, (w) => w.category)) await store.addCards(topic, category, own.map((w) => w.card));
  }), Math.min(AT_ONCE, ai.atOnce ?? AT_ONCE));
}
