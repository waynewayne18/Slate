import { SlateError, type BuildStatus, type Category, type Outline } from "@slate/shared";
import type { Random } from "@slate/engine";
import { runPool } from "../pool.ts";
import type { AiProvider, FindImage, GetProvider } from "../ports.ts";
import type { TopicStore } from "../storage/topic-store.ts";
import * as prompts from "./prompts.ts";
import { mergeOutline, toCards, toNotes, toQuestions } from "./normalise.ts";
import { CardsReply, NotesReply, OutlineReply, QuestionsReply } from "./schemas.ts";

export interface BuilderDeps { store: TopicStore; getProvider: GetProvider; findImage: FindImage; random: Random }

const JOBS_AT_ONCE = 3;
/** Few enough that a full set of questions fits in one reply. */
const CONCEPTS_PER_REPLY = 3;

/**
 * Turns a topic's material into an outline, questions, cards and notes.
 * Each finished part is saved, so a build that stops part way carries on from there.
 */
export class ContentBuilder {
  private readonly running = new Map<string, Promise<unknown>>();
  private readonly building = new Set<string>();
  constructor(private readonly deps: BuilderDeps) {}

  /** The app may have closed mid-build, or a build may have started but not saved yet, so memory wins over disk. */
  async status(topic: string): Promise<BuildStatus> {
    const saved = await this.deps.store.build(topic);
    if (this.building.has(topic)) return saved.state === "running" ? saved : { state: "running", step: "Starting", done: 0, total: 1, gaps: [] };
    return saved.state === "running" ? { ...saved, state: "failed", error: "Slate closed before this finished. Start it again to carry on." } : saved;
  }

  start(topic: string): Promise<void> {
    return this.exclusive(topic, async () => {
      this.building.add(topic);
      try { await this.build(topic); } finally { this.building.delete(topic); }
    });
  }

  /** More questions for one category, steered by what the student asked for. */
  moreQuestions(topic: string, category: Category, request?: string): Promise<number> {
    return this.exclusive(topic, async () => {
      const ai = await this.deps.getProvider();
      return (await this.questions(ai, topic, prompts.asMaterial(await this.deps.store.material(topic)), category, request)).added;
    });
  }

  private exclusive<T>(topic: string, work: () => Promise<T>): Promise<T> {
    if (this.running.has(topic)) return Promise.reject(new SlateError("This topic is already being worked on. Try again when it's ready.", "conflict"));
    const job = work().finally(() => this.running.delete(topic));
    this.running.set(topic, job);
    return job;
  }

  private async build(topic: string): Promise<void> {
    const status: BuildStatus = { state: "running", step: "Reading your material", done: 0, total: 1, gaps: [] };
    let saving = Promise.resolve();
    // One at a time, so an older status can't land on top of a newer one.
    const report = (patch: Partial<BuildStatus>) => {
      const next = { ...Object.assign(status, patch) };
      return (saving = saving.then(() => this.deps.store.saveBuild(topic, next)));
    };
    try {
      await report({});
      const ai = await this.deps.getProvider();
      const jobs = await this.jobs(ai, topic, (gaps) => status.gaps.push(...gaps));
      await report({ step: "Writing questions, flashcards and notes", total: jobs.length });
      await runPool(jobs.map((job) => () => job().then(() => report({ done: status.done + 1 }))), JOBS_AT_ONCE);
      await report({ state: "done", step: "Ready" });
    } catch (error) {
      await report({ state: "failed", error: error instanceof Error ? error.message : String(error) });
      throw error;
    }
  }

  /** Only what is still missing: a finished topic has no jobs, and a stopped one has the rest. */
  private async jobs(ai: AiProvider, topic: string, onGaps: (gaps: string[]) => void): Promise<(() => Promise<void>)[]> {
    const { store } = this.deps;
    const { categories } = await this.outline(ai, topic);
    const material = prompts.asMaterial(await store.material(topic));
    const have = {
      questions: new Set((await store.questions(topic)).map((q) => q.conceptId)),
      cards: new Set((await store.cards(topic)).map((c) => c.conceptId)),
      notes: new Set((await store.notes(topic)).flatMap((n) => n.conceptIds)),
    };
    const missing = (category: Category, from: ReadonlySet<string>) => category.concepts.filter((c) => !from.has(c.id));
    return categories.flatMap((category) => {
      const uncarded = { ...category, concepts: missing(category, have.cards) };
      return [
        ...chunk(missing(category, have.questions), CONCEPTS_PER_REPLY).map((concepts) => async () => onGaps((await this.questions(ai, topic, material, { ...category, concepts })).gaps)),
        ...(uncarded.concepts.length ? [async () => store.addCards(topic, category.id, toCards(uncarded, await ai.generate({ ...prompts.cards(uncarded), material, schema: CardsReply })))] : []),
        // Notes read as one piece, so a category that gained concepts is written again in full.
        ...(missing(category, have.notes).length ? [() => this.notes(ai, topic, material, category)] : []),
      ];
    });
  }

  private async outline(ai: AiProvider, topic: string): Promise<Outline> {
    const { store } = this.deps;
    const known = await store.outline(topic);
    const sources = (await store.sources(topic)).map((s) => s.id);
    const added = new Set(sources.filter((id) => !known.sourceIds.includes(id)));
    if (!added.size) return known;
    const material = prompts.asMaterial(await store.material(topic, added));
    const outline = mergeOutline(known, await ai.generate({ ...prompts.outline(known.categories), material, schema: OutlineReply, effort: "high" }), sources);
    if (!outline.categories.length) throw new SlateError("No concepts were found in this material. Add some notes with more in them.", "output");
    await store.saveOutline(topic, outline);
    return outline;
  }

  private async notes(ai: AiProvider, topic: string, material: string, category: Category): Promise<void> {
    // The notes are still worth having without the web, so a failed search only removes the links.
    const findings = await ai.text({ ...prompts.research(category), material, web: true }).catch(() => "");
    const reply = await ai.generate({ ...prompts.notes(category, findings), material, schema: NotesReply });
    await this.deps.store.saveNotes(topic, toNotes(category, reply, findings));
  }

  private async questions(ai: AiProvider, topic: string, material: string, category: Category, request?: string): Promise<{ added: number; gaps: string[] }> {
    const { store, findImage, random } = this.deps;
    const concepts = new Set(category.concepts.map((c) => c.id));
    const ask = async (instruction?: string) => {
      const existing = (await store.questions(topic)).filter((q) => concepts.has(q.conceptId));
      const reply = await ai.generate({ ...prompts.questions(category, [...new Set(existing.map((q) => q.idea))], instruction), material, schema: QuestionsReply, effort: "high" });
      const result = await toQuestions(category, reply, existing, findImage, random);
      await store.addQuestions(topic, result.questions);
      return { added: result.questions.length, gaps: result.gaps };
    };
    const first = await ask(request);
    if (!first.gaps.length) return first;
    const second = await ask(`More variations of exactly these ideas, keeping each idea's wording: ${first.gaps.join("; ")}`);
    return { added: first.added + second.added, gaps: second.gaps };
  }
}

const chunk = <T>(items: readonly T[], size: number): T[][] => Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));
