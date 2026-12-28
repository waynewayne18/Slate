import { inUse, SnowError, type Api, type Card, type OpenQuestion, type Question, type Source, type Topic } from "@snow/shared";
import { reviewedConcepts, type Random } from "@snow/engine";
import { ContentBuilder } from "./content/builder.ts";
import { findDoubt } from "./content/material.ts";
import { cardsToCsv } from "./content/cards-csv.ts";
import { untested } from "./content/normalise.ts";
import { planChange } from "./customise/plan.ts";
import { following, SnowMdFile } from "./customise/snow-md.ts";
import { Moods } from "./perry/mood.ts";
import { Temper } from "./perry/temper.ts";
import { Learner, taste } from "./feedback/learn.ts";
import { RatingStore } from "./feedback/ratings.ts";
import { isNewer } from "./newer.ts";
import type { Connections, Files, FindImage, FindRelease, GetProvider, MakePdf, ReadUpload } from "./ports.ts";
import { FolderStore } from "./storage/folder-store.ts";
import { SettingsStore } from "./storage/settings-store.ts";
import { TopicStore } from "./storage/topic-store.ts";
import { checkRecall, correctRecall } from "./study/recall.ts";
import { StudyService } from "./study/study-service.ts";
import { Tutor } from "./study/tutor.ts";

export interface SnowDeps {
  files: Files; connections: Connections; readUpload: ReadUpload; makePdf: MakePdf; findImage: FindImage; findRelease: FindRelease;
  /** Of this copy of Snow Study, such as 0.1.0. */
  version: string;
  /** Whether it came from a store, which then looks for new versions itself. */
  store?: boolean;
  random?: Random; now?: () => number;
  /** Is told of a mistake in Snow Study itself that happened in work nobody is waiting for. */
  onBug?: (error: unknown) => void;
}

/** The whole app without its screens. Give it adapters for the outside world and it answers everything in `Api`. */
export function createSnow({ files, connections, readUpload, makePdf, findImage, findRelease, version, store: fromStore = false, random = Math.random, now = Date.now, onBug = console.error }: SnowDeps): Api {
  const settings = new SettingsStore(files);
  const store = new TopicStore(files, now), folders = new FolderStore(files), temper = new Temper(), snowMd = new SnowMdFile(files, temper);
  const ratings = new RatingStore(files, store), moods = new Moods(files, store, temper, now);
  const getProvider: GetProvider = async () => {
    const { connection, models } = await settings.get();
    // A program that was already signed in works without being picked first.
    const id = connection || (await connections.list()).find((c) => c.ready)?.id;
    if (!id) throw new SnowError("Connect an AI on the Your AI page first.", "auth");
    return following(await connections.open(id, models[id]), await snowMd.inUse());
  };
  const builder = new ContentBuilder({
    store, getProvider, findImage, random, now, checks: async () => (await settings.get()).checkQuestions,
    taste: async (topic, what) => ((await settings.get()).ratings ? taste((await ratings.get()).ratings, topic, what) : ""),
  }), learner = new Learner(ratings, snowMd, getProvider);
  const study = new StudyService(store, getProvider, random, now);
  const tutor = new Tutor(store, getProvider, builder, temper, moods, now);

  const known = async (id: string): Promise<Topic> => {
    const topic = await store.topic(id);
    if (!topic) throw new SnowError("That topic doesn't exist.", "missing");
    return topic;
  };
  const sourceOf = async (topic: string, id: string): Promise<Source> => {
    const source = (await store.sources(topic)).find((s) => s.id === id);
    if (!source) throw new SnowError("That material isn't in this topic.", "missing");
    return source;
  };
  const cardOf = async (topic: string, id: string): Promise<Card> => {
    const card = (await store.cards(topic)).find((c) => c.id === id);
    if (!card) throw new SnowError("That flashcard isn't in this topic.", "missing");
    return card;
  };
  const knownFolder = async (id: string): Promise<string> => {
    if (!(await folders.all()).some((f) => f.id === id)) throw new SnowError("That folder doesn't exist.", "missing");
    return id;
  };
  /** Every call on a topic checks that the topic exists first. */
  const on = <A extends unknown[], R>(work: (topic: string, ...rest: A) => Promise<R>) => async (id: string, ...rest: A): Promise<R> => work((await known(id)).id, ...rest);

  return {
    topics: async () => Promise.all((await store.topics()).map(async (topic) => {
      const [sources, build, outline, sessions, questions] = await Promise.all([store.sources(topic.id), builder.status(topic.id), store.outline(topic.id), store.sessions(topic.id), store.questions(topic.id)]);
      const concepts = outline.categories.flatMap((c) => c.concepts), reviewed = reviewedConcepts(sessions, questions);
      return { ...topic, sources: sources.length, state: build.state, coverage: { covered: concepts.filter((c) => reviewed.has(c.id)).length, total: concepts.length } };
    })),
    topic: async (id) => {
      const topic = await known(id);
      const [sources, outline, build, allQuestions, cards, notes] = await Promise.all([store.sources(id), store.outline(id), builder.status(id), store.questions(id), store.cards(id), store.notes(id)]);
      const questions = inUse(allQuestions);
      return { ...topic, sources, outline, build, made: { questions: questions.length, cards: inUse(cards).length, notes: notes.length }, gaps: outline.categories.flatMap((c) => untested(c, questions).map(({ name }) => ({ categoryId: c.id, concept: name }))) };
    },
    createTopic: (name) => store.createTopic(name),
    changeTopic: on(async (topic, change) => {
      if (change.folder) await knownFolder(change.folder);
      return store.changeTopic(topic, change);
    }),
    removeTopic: on(async (topic) => {
      if (builder.busy(topic)) throw new SnowError("Snow Study is still writing for this topic. Delete it when that has finished.", "conflict");
      await store.removeTopic(topic);
      await ratings.forget(topic);
    }),

    folders: () => folders.all(),
    createFolder: (name) => folders.create(name),
    renameFolder: async (id, name) => folders.rename(await knownFolder(id), name),
    removeFolder: async (id) => {
      await knownFolder(id);
      for (const topic of await store.topics()) if (topic.folder === id) await store.changeTopic(topic.id, { folder: "" });
      await folders.remove(id);
    },

    addText: on((topic, text, name = "Pasted text") => store.addSource(topic, name, text)),
    addFile: on(async (topic, file) => {
      const { text, type } = await readUpload(file, getProvider);
      return store.addSource(topic, file.name, text, { ...file, type });
    }),
    sourceText: on(async (topic, sourceId) => (await store.sourceText(topic, await sourceOf(topic, sourceId))) ?? ""),
    sourceFile: on(async (topic, sourceId) => {
      const source = await sourceOf(topic, sourceId), data = await store.sourceFile(topic, source);
      if (!data || !source.file) throw new SnowError("Snow Study has only the words of this file.", "missing");
      return { name: source.name, type: source.file, data };
    }),
    keepFile: on(async (topic, sourceId, file) => {
      const source = await sourceOf(topic, sourceId), differs = new SnowError(`That isn't the same file as ${source.name}. Choose the one you added to this topic.`, "invalid");
      const { text, type } = await readUpload(file, () => Promise.reject(differs));
      if (withoutSpace(text) !== withoutSpace((await store.sourceText(topic, source)) ?? "")) throw differs;
      return store.keepFile(topic, source, { ...file, type });
    }),
    doubt: on(async (topic) => findDoubt(await getProvider(), store, topic)),
    build: on(async (topic) => {
      if (!(await store.sources(topic)).length) throw new SnowError("Add some material first.", "conflict");
      if (builder.busy(topic)) throw new SnowError("Snow Study is still writing for this topic. Try again when that has finished.", "conflict");
      await getProvider();
      // The screens read what went wrong from the build status.
      builder.start(topic).catch((error: unknown) => { if (!(error instanceof SnowError)) onBug(error); });
    }),

    cards: on((topic) => store.cards(topic)),
    saveCard: on(async (topic, { id, conceptId, front, back }) => {
      if (id) {
        const card = { ...await cardOf(topic, id), front, back, own: true as const };
        await store.changeCard(topic, card);
        return card;
      }
      const category = (await store.outline(topic)).categories.find((c) => c.concepts.some((x) => x.id === conceptId));
      if (!category) throw new SnowError("That concept isn't in this topic.", "missing");
      const card: Card = { id: crypto.randomUUID(), conceptId, front, back, own: true };
      await store.addCards(topic, category.id, [card]);
      return card;
    }),
    removeCard: on(async (topic, cardId) => store.retire(topic, "cards", (await cardOf(topic, cardId)).id, true)),
    cardMarks: on((topic) => store.cardMarks(topic)),
    markCard: on(async (topic, cardId, known) => store.markCard(topic, (await cardOf(topic, cardId)).id, known)),
    notes: on((topic) => store.notes(topic)),
    questions: on(async (topic) => (await store.questions(topic)).map(withoutAnswer)),
    writeMore: on((topic, more) => builder.writeMore(topic, more)),
    rewrite: on((topic, change) => builder.rewrite(topic, change)),
    planChange: on(async (topic, wish) => planChange(wish, await store.outline(topic), await snowMd.inUse(), getProvider, temper)),
    exportCards: async (id) => ({ name: `${(await known(id)).name} flashcards.csv`, type: "text/csv", data: new TextEncoder().encode(cardsToCsv(inUse(await store.cards(id)))) }),
    exportNotes: async (id) => { const { name } = await known(id); return { name: `${name} notes.pdf`, type: "application/pdf", data: await makePdf(name, await store.notes(id)) }; },

    currentSession: on(async (topic, mode) => (await study.current(topic, mode)) ?? null),
    startSession: on((topic, mode, options) => study.start(topic, mode, options)),
    advance: on(async (topic, sessionId, position, answer) => study.advance(topic, sessionId, position, answer, (await settings.get()).showMarks === "immediately")),
    goToStep: on((topic, sessionId, position) => study.goTo(topic, sessionId, position)),
    saveAnswer: on((topic, sessionId, questionId, answer) => study.saveAnswer(topic, sessionId, questionId, answer)),
    finishSession: on((topic, sessionId) => study.finish(topic, sessionId)),
    quickfire: on(async (topic, from) => { const question = await study.quickfire(topic, from); return question ? withoutAnswer(question) : null; }),
    answerQuickfire: on((topic, questionId, answer) => study.answer(topic, questionId, answer, "quickfire")),

    recalls: on((topic) => store.recalls(topic)),
    checkRecall: on((topic, written) => checkRecall(store, getProvider, topic, written, now)),
    correctRecall: on((topic, recallId, conceptId, state) => correctRecall(store, topic, recallId, conceptId, state)),

    ratings: on((topic) => ratings.of(topic)),
    rate: on((topic, rating) => ratings.rate(topic, rating)),

    attempts: on((topic) => store.attempts(topic)),
    sessions: on((topic) => store.sessions(topic)),
    progress: on((topic) => study.progress(topic)),
    studyTimes: on((topic) => store.studyTimes(topic)),
    saveStudyTime: on((topic, time) => store.saveStudyTime(topic, time)),
    removeStudyTime: on((topic, id) => store.removeStudyTime(topic, id)),
    chat: on((topic) => store.chat(topic)),
    ask: on((topic, text, events = {}) => tutor.reply(topic, text, events)),

    perry: () => moods.get(),
    noteReading: () => moods.noteReading(),

    snowMd: () => snowMd.get(),
    saveSnowMd: (text) => snowMd.save(text, getProvider),
    learned: async () => { const { ratings: rated, suggestions } = await settings.get(); return learner.lines(rated && suggestions); },
    unlearn: (line) => learner.unlearn(line),

    settings: () => settings.get(),
    saveSettings: (change) => settings.update(change),
    connections: () => connections.list(),
    connect: async (id, key) => {
      const result = await connections.connect(id, key);
      // The first connection a student sets up is the one they mean to use.
      if (!(await settings.get()).connection) await settings.update({ connection: id });
      return result;
    },
    disconnect: (id) => connections.disconnect(id),
    about: async () => ({ version, store: fromStore }),
    lookForUpdate: async () => {
      const newest = fromStore ? undefined : await findRelease();
      return { version, ...(newest && isNewer(newest.version, version) ? { newer: newest } : {}) };
    },
  };
}

const withoutSpace = (text: string) => text.replace(/\s+/g, "");

function withoutAnswer(q: Question): OpenQuestion {
  const { id, type, categoryId, conceptId, marks, prompt, figure, retired } = q;
  return { id, type, categoryId, conceptId, marks, prompt, ...(figure ? { figure } : {}), ...(retired ? { retired } : {}), ...(q.type === "mcq" ? { options: q.options } : {}) };
}
