import { SlateError, type BuildStatus, type Category, type More, type Outline, type Question } from "@slate/shared";
import type { Random } from "@slate/engine";
import { runPool } from "../pool.ts";
import type { AiProvider, FindImage, GetProvider } from "../ports.ts";
import type { TopicStore } from "../storage/topic-store.ts";
import { Forecast } from "./forecast.ts";
import { readMaterial } from "./material.ts";
import * as prompts from "./prompts.ts";
import { findGaps, mergeOutline, toCards, toNotes, toQuestions } from "./normalise.ts";
import { CardsReply, NotesReply, OutlineReply, QuestionsReply } from "./schemas.ts";

export interface BuilderDeps { store: TopicStore; getProvider: GetProvider; findImage: FindImage; random: Random; now: () => number }

const JOBS_AT_ONCE = 3;
/** Questions take the longest to write, so a request asks for few enough concepts that several can be written side by side. */
const CONCEPTS_PER_REPLY = 2;
/** How long each kind of request took in a trial with Claude Opus 5.6. */
const SECONDS = { cards: 10, notes: 60, questions: (concepts: number) => 15 + 50 * concepts };
interface Job { seconds: number; run: () => Promise<unknown> }
interface Building { status: BuildStatus; forecast?: Forecast }

/**
 * Turns a topic's material into an outline, questions, cards and notes.
 * Each finished part is saved, so a build that stops part way carries on from there.
 */
export class ContentBuilder {
  private readonly running = new Map<string, Promise<unknown>>();
  /** The latest news of the builds that are going on now. */
  private readonly building = new Map<string, Building>();
  constructor(private readonly deps: BuilderDeps) {}

  /** A build that is going on answers from memory, because it can have ended by the time its file has been read. */
  async status(topic: string): Promise<BuildStatus> {
    const current = this.current(topic);
    if (current) return current;
    const saved = await this.deps.store.build(topic);
    // Nobody is working on it, so the app closed in the middle, unless a build started just now.
    return this.current(topic) ?? (saved.state === "running" ? { ...saved, state: "failed", error: "Slate closed before this finished. Start it again to carry on." } : saved);
  }
  private current(topic: string): BuildStatus | undefined {
    const { status, forecast } = this.building.get(topic) ?? {};
    return status && forecast ? { ...status, secondsLeft: Math.round((forecast.readyAt() - this.deps.now()) / 1000) } : status;
  }

  /** Whether anything is being written for the topic, by a build or because the student asked for more questions. */
  busy(topic: string): boolean { return this.running.has(topic); }

  start(topic: string): Promise<void> {
    return this.exclusive(topic, () => this.build(topic));
  }

  /** Adds to what a finished topic has. Returns how many cards or questions were added. */
  writeMore(topic: string, { what, categoryId, request }: More): Promise<number> {
    const { store, getProvider } = this.deps;
    return this.exclusive(topic, async () => {
      const { categories } = await store.outline(topic), wanted = categories.filter((c) => !categoryId || c.id === categoryId);
      if (!wanted.length) throw categoryId ? new SlateError("That category doesn't exist.", "missing") : new SlateError("Prepare this topic first. Then Slate can write more for it.", "conflict");
      const ai = await getProvider(), material = await readMaterial(store, topic), asked = request && prompts.onlyWhatFits(request);
      const bank = what === "questions" ? await store.questions(topic) : [];
      const jobs = wanted.flatMap((category) => what === "cards" ? [() => this.cards(ai, topic, material, category, asked)]
        : questionJobs(category, bank, asked).map((job) => () => this.questions(ai, topic, material, job.category, job.request)));
      let added = 0;
      await runPool(jobs.map((job) => async () => { const count = await job(); added += count; }), ai.atOnce ?? JOBS_AT_ONCE);
      return added;
    });
  }

  private exclusive<T>(topic: string, work: () => Promise<T>): Promise<T> {
    if (this.running.has(topic)) return Promise.reject(new SlateError("This topic is already being worked on. Try again when it's ready.", "conflict"));
    // Both at once, so a topic that says it's ready is free for more work.
    const job = work().finally(() => { this.building.delete(topic); this.running.delete(topic); });
    this.running.set(topic, job);
    return job;
  }

  private async build(topic: string): Promise<void> {
    const status: BuildStatus = { state: "running", step: "Reading your material", done: 0, total: 1 };
    let saving = Promise.resolve(), forecast: Forecast | undefined;
    // One at a time, so an older status can't land on top of a newer one.
    const report = (patch: Partial<BuildStatus>) => {
      const next = { ...Object.assign(status, patch) };
      if (next.state === "running") this.building.set(topic, { status: next, ...(forecast ? { forecast } : {}) });
      return (saving = saving.then(() => this.deps.store.saveBuild(topic, next)));
    };
    try {
      await report({});
      const ai = await this.deps.getProvider();
      const jobs = await this.jobs(ai, topic), atOnce = ai.atOnce ?? JOBS_AT_ONCE, clock = new Forecast(jobs.map((job) => job.seconds), atOnce, this.deps.now);
      forecast = clock;
      await report({ step: "Writing notes, flashcards and questions", total: jobs.length });
      await runPool(jobs.map(({ run }) => async () => {
        const job = clock.start();
        await run();
        clock.finish(job);
        await report({ done: status.done + 1 });
      }), atOnce);
      await report({ state: "done", step: "Ready" });
    } catch (error) {
      await report({ state: "failed", ...(error instanceof SlateError ? { error: error.message, kind: error.kind } : { error: "Something went wrong while this topic was being prepared. The finished parts are saved." }) });
      throw error;
    }
  }

  /** Only what is still missing: a finished topic has no jobs, and a stopped one has the rest. */
  private async jobs(ai: AiProvider, topic: string): Promise<Job[]> {
    const { store } = this.deps;
    const { categories } = await this.outline(ai, topic);
    const material = await readMaterial(store, topic);
    const have = {
      questions: new Set((await store.questions(topic)).map((q) => q.conceptId)),
      cards: new Set((await store.cards(topic)).map((c) => c.conceptId)),
      notes: new Set((await store.notes(topic)).flatMap((n) => n.conceptIds)),
    };
    const missing = (category: Category, from: ReadonlySet<string>) => category.concepts.filter((c) => !from.has(c.id));
    const toRead = categories.flatMap((category): Job[] => {
      const uncarded = { ...category, concepts: missing(category, have.cards) };
      return [
        ...(uncarded.concepts.length ? [{ seconds: SECONDS.cards, run: () => this.cards(ai, topic, material, uncarded) }] : []),
        // Notes read as one piece, so a category that gained concepts is written again in full.
        ...(missing(category, have.notes).length ? [{ seconds: SECONDS.notes, run: () => this.notes(ai, topic, material, category) }] : []),
      ];
    });
    const toAnswer = categories.flatMap((category) => chunk(missing(category, have.questions), CONCEPTS_PER_REPLY)
      .map((concepts): Job => ({ seconds: SECONDS.questions(concepts.length), run: () => this.questions(ai, topic, material, { ...category, concepts }) })));
    // Enough questions to start a session, then all there is to read, because the other questions take most of the time.
    return [...toAnswer.slice(0, 1), ...toRead, ...toAnswer.slice(1)];
  }

  private async outline(ai: AiProvider, topic: string): Promise<Outline> {
    const { store } = this.deps;
    const known = await store.outline(topic);
    const sources = (await store.sources(topic)).map((s) => s.id);
    const added = new Set(sources.filter((id) => !known.sourceIds.includes(id)));
    if (!added.size) return known;
    const material = await readMaterial(store, topic, added);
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

  private async cards(ai: AiProvider, topic: string, material: string, category: Category, request?: string): Promise<number> {
    const { store } = this.deps, concepts = new Set(category.concepts.map((c) => c.id));
    const existing = (await store.cards(topic)).filter((c) => concepts.has(c.conceptId));
    const added = toCards(category, await ai.generate({ ...prompts.cards(category, existing.map((c) => c.front), request), material, schema: CardsReply }), existing);
    await store.addCards(topic, category.id, added);
    return added.length;
  }

  /** Ideas that come back with too few variations are asked for once more. Returns how many questions were added. */
  private async questions(ai: AiProvider, topic: string, material: string, category: Category, request?: string): Promise<number> {
    const { store, findImage, random } = this.deps;
    const concepts = new Set(category.concepts.map((c) => c.id));
    const others = (await store.outline(topic)).categories.flatMap((c) => c.concepts).filter((c) => !concepts.has(c.id)).map((c) => c.name);
    const ask = async (instruction?: string) => {
      const existing = (await store.questions(topic)).filter((q) => concepts.has(q.conceptId));
      const reply = await ai.generate({ ...prompts.questions(category, others, [...new Set(existing.map((q) => q.idea))], instruction), material, schema: QuestionsReply, effort: "high" });
      const { questions, gaps } = await toQuestions(category, reply, existing, findImage, random);
      await store.addQuestions(topic, questions);
      return { added: questions.length, gaps };
    };
    const first = await ask(request);
    return first.gaps.length ? first.added + (await ask(prompts.variationsOf(first.gaps))).added : first.added;
  }
}

/** What to ask for when a student wants more questions. The model finds the concepts a request is about. Without one, ideas with too few variations come first, and then something new on every concept. */
function questionJobs(category: Category, bank: readonly Question[], request?: string): { category: Category; request: string }[] {
  if (request) return [{ category, request }];
  const thin = { ...category, concepts: category.concepts.filter((concept) => findGaps({ ...category, concepts: [concept] }, bank).length) };
  if (thin.concepts.length) return [{ category: thin, request: prompts.variationsOf(findGaps(thin, bank)) }];
  return chunk(category.concepts, CONCEPTS_PER_REPLY).map((concepts) => ({ category: { ...category, concepts }, request: prompts.NEW_ONES }));
}

const chunk = <T>(items: readonly T[], size: number): T[][] => Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));
