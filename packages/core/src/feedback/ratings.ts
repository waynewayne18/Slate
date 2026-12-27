import { Learned, Rating, SnowError, type Rate } from "@snow/shared";
import { z } from "zod";
import type { Files } from "../ports.ts";
import { JsonFiles } from "../storage/json-files.ts";
import type { TopicStore } from "../storage/topic-store.ts";

const PATH = "feedback.json", KEPT = 400, MOST_LETTERS = 300;
/** With enough about what was rated to learn from it later, even if that is gone by then. */
const Kept = Rating.extend({ topic: z.string(), text: z.string() });
export type Kept = z.infer<typeof Kept>;
const Feedback = z.object({
  ratings: z.array(Kept),
  /** How many were added since the AI last looked for a pattern. */
  fresh: z.number(),
  /** A line that couldn't go into snow.md yet. */
  waiting: Learned.optional(),
  /** The lines that the agent put in snow.md, the newest last. */
  learned: z.array(Learned).default([]),
  /** The lines that the student didn't want. */
  declined: z.array(z.string()),
});
type Feedback = z.infer<typeof Feedback>;
const NONE: Feedback = { ratings: [], fresh: 0, learned: [], declined: [] };

/** What the student thought of the questions, cards and notes, in all topics together. It stays on this computer, apart from what goes along with a request to the AI. */
export class RatingStore {
  private readonly json: JsonFiles;
  constructor(files: Files, private readonly store: TopicStore) { this.json = new JsonFiles(files); }

  async get(): Promise<Feedback> { return (await this.json.get(Feedback, PATH)) ?? NONE; }
  change(work: (old: Feedback) => Feedback): Promise<Feedback> { return this.json.change(Feedback, PATH, (old = NONE) => work(old)); }

  async of(topic: string): Promise<Rating[]> { return (await this.get()).ratings.filter((r) => r.topic === topic).map(({ topic: _topic, text: _text, ...rating }) => rating); }
  forget(topic: string): Promise<unknown> { return this.change((old) => ({ ...old, ratings: old.ratings.filter((r) => r.topic !== topic) })); }

  /** Saves a rating, or takes it back. A question or card that gets a thumbs down is out of sight from then on, and comes back if the student changes their mind. */
  async rate(topic: string, { what, id, good, why }: Rate): Promise<void> {
    const about = await this.textOf(topic, what, id), same = (r: Kept) => r.topic === topic && r.what === what && r.id === id;
    if (about === undefined) throw new SnowError("That isn't in this topic any more.", "missing");
    let before: Kept | undefined;
    await this.change((old) => {
      before = old.ratings.find(same);
      const others = old.ratings.filter((r) => !same(r));
      return good === null ? { ...old, ratings: others } : { ...old, fresh: old.fresh + (before ? 0 : 1), ratings: [...others, { topic, what, id, good, ...(why && !good ? { why } : {}), text: about.slice(0, MOST_LETTERS) }].slice(-KEPT) };
    });
    const hidden = good === false;
    if (what !== "notes" && hidden !== (before?.good === false)) await this.store.retire(topic, what, id, hidden);
  }

  private async textOf(topic: string, what: Rate["what"], id: string): Promise<string | undefined> {
    if (what === "questions") return (await this.store.questions(topic)).find((q) => q.id === id)?.prompt;
    if (what === "cards") return (await this.store.cards(topic)).find((c) => c.id === id)?.front;
    return (await this.store.notes(topic)).find((n) => n.categoryId === id)?.title;
  }
}
