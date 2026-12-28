import { inUse, SnowError, type BuildStatus, type Category, type More, type NoteSection, type Outline, type Question, type Rewrite } from "@snow/shared";
import type { Random } from "@snow/engine";
import { runPool } from "../pool.ts";
import type { AiProvider, FindImage, GetProvider } from "../ports.ts";
import type { TopicStore } from "../storage/topic-store.ts";
import { Forecast } from "./forecast.ts";
import { readMaterial } from "./material.ts";
import * as prompts from "./prompts.ts";
import { mergeOutline, toCards, toNotes, toQuestions, untested } from "./normalise.ts";
import { review, reviewed, ReviewReply } from "./review.ts";
import { CardsReply, NotesReply, OutlineReply, QuestionsReply } from "./schemas.ts";

export interface BuilderDeps { store: TopicStore; getProvider: GetProvider; findImage: FindImage; random: Random; now: () => number;
  /** Whether new questions are read once more before they are saved. */
  checks?: () => Promise<boolean>;
  /** What the student's ratings say about how to write for a topic. */
  taste?: (topic: string, what: Rewrite["what"]) => Promise<string>;
}

const JOBS_AT_ONCE = 3;
/** Questions take the longest to write, so a request asks for few enough concepts that several can be written side by side. */
const CONCEPTS_PER_REPLY = 5;
/** Written again, a concept can have many more questions than a new one gets. */
const CONCEPTS_PER_REWRITE = 2;
/** One look around the web serves this many sections. More would leave too little for each. */
const CATEGORIES_PER_SEARCH = 8;
/** How long each kind of request took in a trial with Claude Opus 5.6. */
const SECONDS = { cards: 10, search: 40, notes: 25, questions: (concepts: number) => 15 + 12 * concepts };
/** A guess: what the second reading adds. */
const REVIEW_FACTOR = 1.5;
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
    return this.current(topic) ?? (saved.state === "running" ? { ...saved, state: "failed", error: "Snow Study closed before this finished. Start it again to carry on." } : saved);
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
      const wanted = await this.wanted(topic, categoryId), ai = await getProvider(), material = await readMaterial(store, topic), asked = request && prompts.onlyWhatFits(request);
      const bank = what === "questions" ? inUse(await store.questions(topic)) : [];
      const jobs = wanted.flatMap((category) => what === "cards" ? [() => this.cards(ai, topic, material, category, asked)]
        : questionJobs(category, bank, asked).map((job) => () => this.questions(ai, topic, material, job, asked)));
      return addUp(jobs, ai);
    });
  }

  /** Writes what a finished topic has once more, the way the student asked for. Each part takes the place of its old one when it is ready, so whatever fails stays as it was. */
  rewrite(topic: string, { what, categoryId, request }: Rewrite): Promise<number> {
    const { store, getProvider } = this.deps;
    return this.exclusive(topic, async () => {
      const wanted = await this.wanted(topic, categoryId), ai = await getProvider(), material = await readMaterial(store, topic);
      const notes = new Map((await store.notes(topic)).map((n) => [n.categoryId, n]));
      return addUp(wanted.flatMap((category) => what === "cards" ? [() => this.cards(ai, topic, material, category, request, true)]
        : what === "notes" ? [async () => { await this.notes(ai, topic, material, category, linksOf(notes.get(category.id)), request); return 1; }]
        : chunk(category.concepts, CONCEPTS_PER_REWRITE).map((concepts) => () => this.questions(ai, topic, material, { ...category, concepts }, request, true))), ai);
    });
  }

  private async wanted(topic: string, categoryId?: string): Promise<Category[]> {
    const wanted = (await this.deps.store.outline(topic)).categories.filter((c) => !categoryId || c.id === categoryId);
    if (!wanted.length) throw categoryId ? new SnowError("That category doesn't exist.", "missing") : new SnowError("Prepare this topic first. Then Snow Study can write more for it.", "conflict");
    return wanted;
  }

  private exclusive<T>(topic: string, work: () => Promise<T>): Promise<T> {
    if (this.running.has(topic)) return Promise.reject(new SnowError("This topic is already being worked on. Try again when it's ready.", "conflict"));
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
      await report({ state: "failed", ...(error instanceof SnowError ? { error: error.message, kind: error.kind } : { error: "Something went wrong while this topic was being prepared. The finished parts are saved." }) });
      throw error;
    }
  }

  /** Only what is still missing: a finished topic has no jobs, and a stopped one has the rest. */
  private async jobs(ai: AiProvider, topic: string): Promise<Job[]> {
    const { store } = this.deps;
    const { categories } = await this.outline(ai, topic);
    const material = await readMaterial(store, topic);
    const have = {
      questions: new Set(inUse(await store.questions(topic)).map((q) => q.conceptId)),
      cards: new Set(inUse(await store.cards(topic)).map((c) => c.conceptId)),
      notes: new Set((await store.notes(topic)).flatMap((n) => n.conceptIds)),
    };
    const missing = (category: Category, from: ReadonlySet<string>) => category.concepts.filter((c) => !from.has(c.id));
    // Notes read as one piece, so a category that gained concepts is written again in full.
    const toNote = categories.filter((category) => missing(category, have.notes).length), findings = new Map<string, () => Promise<string>>();
    const toFind = chunk(toNote, CATEGORIES_PER_SEARCH).map((group): Job => {
      const find = once(() => this.lookUp(ai, material, group));
      for (const { id } of group) findings.set(id, find);
      return { seconds: SECONDS.search, run: find };
    });
    const toRead = categories.flatMap((category): Job[] => {
      const uncarded = { ...category, concepts: missing(category, have.cards) };
      return [
        ...(uncarded.concepts.length ? [{ seconds: SECONDS.cards, run: () => this.cards(ai, topic, material, uncarded) }] : []),
        ...(toNote.includes(category) ? [{ seconds: SECONDS.notes, run: async () => this.notes(ai, topic, material, category, await findings.get(category.id)!()) }] : []),
      ];
    });
    const slower = (await this.deps.checks?.()) ? REVIEW_FACTOR : 1;
    const toAnswer = categories.flatMap((category) => chunk(missing(category, have.questions), CONCEPTS_PER_REPLY)
      .map((concepts): Job => ({ seconds: SECONDS.questions(concepts.length) * slower, run: () => this.questions(ai, topic, material, { ...category, concepts }) })));
    // Enough questions to start a session, then all there is to read, because the other questions take most of the time.
    return [...toAnswer.slice(0, 1), ...toFind, ...toRead, ...toAnswer.slice(1)];
  }

  private async outline(ai: AiProvider, topic: string): Promise<Outline> {
    const { store } = this.deps;
    const known = await store.outline(topic);
    const sources = (await store.sources(topic)).map((s) => s.id);
    const added = new Set(sources.filter((id) => !known.sourceIds.includes(id)));
    if (!added.size) return known;
    const material = await readMaterial(store, topic, added);
    const outline = mergeOutline(known, await ai.generate({ ...prompts.outline(known.categories), material, schema: OutlineReply, effort: "high" }), sources);
    if (!outline.categories.length) throw new SnowError("No concepts were found in this material. Add some notes with more in them.", "output");
    await store.saveOutline(topic, outline);
    return outline;
  }

  /** The notes are still worth having without the web, so a failed search only removes the links. */
  private lookUp(ai: AiProvider, material: string, categories: readonly Category[]): Promise<string> {
    return ai.text({ ...prompts.research(categories), material, web: true }).catch(() => "");
  }

  /** `findings` are facts from the web, with their links. */
  private async notes(ai: AiProvider, topic: string, material: string, category: Category, findings: string, request?: string): Promise<void> {
    const reply = await ai.generate({ ...await this.asLiked(topic, "notes", prompts.notes(category, findings, request)), material, schema: NotesReply });
    await this.deps.store.saveNotes(topic, toNotes(category, reply, findings));
  }

  private async cards(ai: AiProvider, topic: string, material: string, category: Category, request?: string, again = false): Promise<number> {
    const { store } = this.deps, concepts = new Set(category.concepts.map((c) => c.id));
    const old = inUse(await store.cards(topic)).filter((c) => concepts.has(c.conceptId)), existing = again ? old.filter((c) => c.own) : old;
    const wish = again && request ? prompts.insteadOf(request, []) : request;
    const added = toCards(category, await ai.generate({ ...await this.asLiked(topic, "cards", prompts.cards(category, existing.map((c) => c.front), wish)), material, schema: CardsReply }), existing);
    const covered = new Set(added.map((c) => c.conceptId));
    // The student's own stay. The cards that teach go too. The next smart session writes the ones it needs.
    await store.addCards(topic, category.id, added, new Set(again ? old.filter((c) => !c.own && covered.has(c.conceptId)).map((c) => c.id) : []));
    return added.length;
  }

  /** Adds what the student thought of earlier ones. */
  private async asLiked<T extends { prompt: string }>(topic: string, what: Rewrite["what"], request: T): Promise<T> {
    const taste = await this.deps.taste?.(topic, what);
    return taste ? { ...request, prompt: `${request.prompt}\n\n${taste}` } : request;
  }

  /** The questions are worth having without the second reading, so if that fails they are used as they are. */
  private async checked(ai: AiProvider, material: string, category: Category, written: QuestionsReply, existing: readonly Question[]): Promise<QuestionsReply> {
    if (!written.ideas.length || !(await this.deps.checks?.())) return written;
    const found = await ai.generate({ ...review(category, written, existing.map((q) => q.prompt)), material, schema: ReviewReply, effort: "medium" }).catch(() => undefined);
    return found ? reviewed(written, found) : written;
  }

  /** Concepts that come back without a question are asked for once more. Returns how many questions were added. */
  private async questions(ai: AiProvider, topic: string, material: string, category: Category, request?: string, again = false): Promise<number> {
    const { store, findImage, random } = this.deps;
    const concepts = new Set(category.concepts.map((c) => c.id));
    const others = (await store.outline(topic)).categories.flatMap((c) => c.concepts).filter((c) => !concepts.has(c.id)).map((c) => c.name);
    const inBank = async () => inUse(await store.questions(topic)).filter((q) => concepts.has(q.conceptId));
    const old = again ? await inBank() : [], replaced = new Set(old.map((q) => q.id));
    const ask = async (category: Category, instruction?: string, total?: number) => {
      const existing = (await inBank()).filter((q) => !replaced.has(q.id));
      const written = await ai.generate({ ...await this.asLiked(topic, "questions", prompts.questions(category, others, [...new Set(existing.map((q) => q.idea))], { request: instruction, total })), material, schema: QuestionsReply });
      const reply = await this.checked(ai, material, category, written, existing);
      const { questions, gaps } = await toQuestions(category, reply, existing, findImage, random);
      await store.addQuestions(topic, questions, replaced);
      return { added: questions.length, gaps };
    };
    const first = await ask(category, again && request ? prompts.insteadOf(request, [...new Set(old.map((q) => q.idea))]) : request, old.length);
    // What the student asked for in particular may have nothing to do with some of them.
    const more = first.gaps.length && (again || !request) ? (await ask({ ...category, concepts: first.gaps }, again && request ? prompts.insteadOf(request, []) : undefined)).added : 0;
    if (again) {
      // The cards that taught the old questions would leave out what the new ones ask.
      const left = new Set((await inBank()).map((q) => q.id)), gone = new Set(old.filter((q) => !left.has(q.id)).map((q) => q.ideaId));
      await store.addCards(topic, category.id, [], new Set((await store.cards(topic)).filter((c) => c.ideaId && gone.has(c.ideaId)).map((c) => c.id)));
    }
    return first.added + more;
  }
}

async function addUp(jobs: readonly (() => Promise<number>)[], ai: AiProvider): Promise<number> {
  let added = 0;
  await runPool(jobs.map((job) => async () => { const count = await job(); added += count; }), ai.atOnce ?? JOBS_AT_ONCE);
  return added;
}

/** What the web search for these notes found, as far as it is in them. */
const linksOf = (notes: NoteSection | undefined): string => [...(notes?.blocks ?? []).flatMap((b) => (b.kind === "added" ? [b] : [])), ...(notes?.related ?? [])].filter((b) => b.sourceUrl).map((b) => `${b.text} ${b.sourceTitle} ${b.sourceUrl}`).join("\n");

/** Which concepts to ask about together when a student wants more questions. The model finds those that a request is about. Without one, concepts that have no question yet come first, and then all of them get new ones. */
function questionJobs(category: Category, bank: readonly Question[], request?: string): Category[] {
  if (request) return [category];
  const missing = untested(category, bank);
  return chunk(missing.length ? missing : category.concepts, CONCEPTS_PER_REPLY).map((concepts) => ({ ...category, concepts }));
}

/** The first call does the work, and every later one gets the same answer. */
const once = <T>(work: () => Promise<T>) => { let answer: Promise<T> | undefined; return () => (answer ??= work()); };

const chunk = <T>(items: readonly T[], size: number): T[][] => Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));
