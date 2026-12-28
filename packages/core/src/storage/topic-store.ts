import { z } from "zod";
import { Attempt, BuildStatus, Card, CardMarks, ChatMessage, NoteSection, Outline, Question, Recall, Session, SnowError, Source, StudyTime, Topic, type FileData, type TopicChange } from "@snow/shared";
import { InOrder } from "../in-order.ts";
import { nameKey, uniqueId } from "../names.ts";
import type { Files } from "../ports.ts";
import { JsonFiles } from "./json-files.ts";

/**
 * topics/<topic>/...                               everything one topic remembers
 * topics/<topic>/sources/<source>.txt              the words of its material
 * topics/<topic>/files/<source>.pdf                the same material as the student added it
 * questions/<topic>/<category>/<concept>.json      the question bank
 */
export class TopicStore {
  private readonly json: JsonFiles;
  private readonly making = new InOrder();
  /** The ids of topics deleted since Snow Study started. A screen can still hold one, and a mark can still be on its way to it. */
  private readonly gone = new Set<string>();
  constructor(private readonly files: Files, private readonly now = () => Date.now()) { this.json = new JsonFiles(files); }

  async topics(): Promise<Topic[]> {
    const all = await Promise.all((await this.files.list("topics")).map((id) => this.topic(id)));
    return all.filter((t) => t !== undefined).sort((a, b) => a.name.localeCompare(b.name));
  }
  topic(id: string) { return this.json.get(Topic, `topics/${id}/topic.json`); }
  createTopic(name: string): Promise<Topic> {
    return this.making.run("topic", async () => {
      // Deleting takes two steps, so a topic can leave its questions behind. They mustn't turn up in a new one.
      const taken = await Promise.all(["topics", "questions"].map((folder) => this.files.list(folder)));
      const id = uniqueId(name, new Set([...taken.flat(), ...this.gone]));
      return this.saveTopic({ id, name, createdAt: new Date(this.now()).toISOString() });
    });
  }
  changeTopic(id: string, change: TopicChange): Promise<Topic> {
    return this.json.change(Topic, `topics/${id}/topic.json`, (old) => {
      if (!old) throw new SnowError("That topic doesn't exist.", "missing");
      const { purpose, folder, ...rest } = { ...old, ...change };
      return { ...rest, ...(purpose ? { purpose } : {}), ...(folder ? { folder } : {}) };
    });
  }
  private async saveTopic(topic: Topic): Promise<Topic> { await this.json.put(`topics/${topic.id}/topic.json`, topic); return topic; }
  async removeTopic(id: string): Promise<void> {
    this.gone.add(id);
    await this.files.remove(`topics/${id}`);
    await this.files.remove(`questions/${id}`);
  }

  async sources(topic: string): Promise<Source[]> { return (await this.json.get(z.array(Source), `topics/${topic}/sources.json`)) ?? []; }
  async addSource(topic: string, name: string, text: string, file?: FileData): Promise<Source> {
    const source: Source = { id: crypto.randomUUID(), name, addedAt: new Date(this.now()).toISOString(), characters: text.length, ...(file ? { file: file.type } : {}) };
    await this.files.write(`topics/${topic}/sources/${source.id}.txt`, text);
    if (file) await this.files.writeBytes(originalPath(topic, source), file.data);
    await this.json.change(z.array(Source), `topics/${topic}/sources.json`, (old = []) => [...old, source]);
    return source;
  }
  sourceText(topic: string, source: Source) { return this.files.read(`topics/${topic}/sources/${source.id}.txt`); }
  sourceFile(topic: string, source: Source) { return this.files.readBytes(originalPath(topic, source)); }
  /** Adds the file to a source that was only text. */
  async keepFile(topic: string, source: Source, { type, data }: FileData): Promise<Source> {
    const kept = { ...source, file: type };
    await this.files.writeBytes(originalPath(topic, source), data);
    await this.json.change(z.array(Source), `topics/${topic}/sources.json`, (old = []) => old.map((s) => (s.id === source.id ? kept : s)));
    return kept;
  }
  /** The text of a topic's sources, or of `only` those with the given ids. With `most`, just the beginning of each. */
  async material(topic: string, only?: ReadonlySet<string>, most?: number): Promise<string> {
    const wanted = (await this.sources(topic)).filter((s) => !only || only.has(s.id));
    const parts = await Promise.all(wanted.map(async (s) =>
      `<source name=${JSON.stringify(s.name)}>\n${((await this.sourceText(topic, s)) ?? "").slice(0, most)}\n</source>`));
    return parts.join("\n\n");
  }

  async outline(topic: string): Promise<Outline> { return (await this.json.get(Outline, `topics/${topic}/outline.json`)) ?? { categories: [], sourceIds: [] }; }
  saveOutline(topic: string, outline: Outline) { return this.json.put(`topics/${topic}/outline.json`, outline); }

  /** In the order the topic should be learned. */
  async cards(topic: string): Promise<Card[]> {
    const order = (await this.outline(topic)).categories.flatMap((c) => c.concepts.map((x) => x.id));
    return (await this.json.all(z.array(Card), `topics/${topic}/cards`)).flat().sort((a, b) => order.indexOf(a.conceptId) - order.indexOf(b.conceptId));
  }
  /** With `replaced`, the cards with these ids retire in the same step. */
  async addCards(topic: string, category: string, cards: Card[], replaced?: ReadonlySet<string>): Promise<void> {
    await this.json.change(z.array(Card), `topics/${topic}/cards/${category}.json`, (old = []) => [...retire(old, replaced), ...cards]);
  }
  /** In the order the topic should be learned. */
  async notes(topic: string): Promise<NoteSection[]> {
    const order = (await this.outline(topic)).categories.map((c) => c.id);
    return (await this.json.all(NoteSection, `topics/${topic}/notes`)).sort((a, b) => order.indexOf(a.categoryId) - order.indexOf(b.categoryId));
  }
  saveNotes(topic: string, notes: NoteSection) { return this.json.put(`topics/${topic}/notes/${notes.categoryId}.json`, notes); }

  async questions(topic: string): Promise<Question[]> {
    const categories = await this.files.list(`questions/${topic}`);
    return (await Promise.all(categories.map((c) => this.json.all(z.array(Question), `questions/${topic}/${c}`)))).flat(2);
  }
  /** Adds to the bank. Existing questions keep their ids, because attempts point at them. Those in `replaced` retire once their concept has new ones. */
  async addQuestions(topic: string, questions: Question[], replaced?: ReadonlySet<string>): Promise<void> {
    for (const [file, added] of Map.groupBy(questions, (q) => `questions/${topic}/${q.categoryId}/${q.conceptId}.json`)) {
      await this.json.change(z.array(Question), file, (old = []) => [...retire(old, replaced), ...added]);
    }
  }

  /** Takes one question or card out of use, or puts it back. */
  async retire(topic: string, what: "questions" | "cards", id: string, retired: boolean): Promise<void> {
    const mark = <T extends { id: string; retired?: true | undefined }>(item: T): T => { if (item.id !== id) return item; const { retired: _was, ...rest } = item; return (retired ? { ...rest, retired: true } : rest) as T; };
    if (what === "questions") {
      const question = (await this.questions(topic)).find((q) => q.id === id);
      if (question) await this.json.change(z.array(Question), `questions/${topic}/${question.categoryId}/${question.conceptId}.json`, (old = []) => old.map(mark));
      return;
    }
    const card = (await this.cards(topic)).find((c) => c.id === id);
    if (card) await this.changeCard(topic, mark(card));
  }
  /** Puts it where the one with the same id was. */
  async changeCard(topic: string, card: Card): Promise<void> {
    const category = (await this.outline(topic)).categories.find((c) => c.concepts.some((x) => x.id === card.conceptId));
    if (category) await this.json.change(z.array(Card), `topics/${topic}/cards/${category.id}.json`, (old = []) => old.map((other) => (other.id === card.id ? card : other)));
  }
  async cardMarks(topic: string): Promise<CardMarks> { return (await this.json.get(CardMarks, `topics/${topic}/card-marks.json`)) ?? {}; }
  async markCard(topic: string, card: string, known: boolean): Promise<void> { await this.json.change(CardMarks, `topics/${topic}/card-marks.json`, (old = {}): CardMarks => ({ ...old, [card]: known ? "known" : "missed" })); }

  async recalls(topic: string): Promise<Recall[]> { return (await this.json.get(z.array(Recall), `topics/${topic}/recalls.json`)) ?? []; }
  /** One with the same id takes the place of the first. */
  async saveRecall(topic: string, recall: Recall): Promise<void> {
    await this.json.change(z.array(Recall), `topics/${topic}/recalls.json`, (old = []) => (old.some(({ id }) => id === recall.id) ? old.map((other) => (other.id === recall.id ? recall : other)) : [...old, recall]));
  }

  attempts(topic: string) { return this.json.lines(Attempt, `topics/${topic}/attempts.jsonl`); }
  addAttempt(topic: string, attempt: Attempt) { return this.json.addLine(`topics/${topic}/attempts.jsonl`, attempt); }
  chat(topic: string) { return this.json.lines(ChatMessage, `topics/${topic}/chat.jsonl`); }
  addChat(topic: string, message: ChatMessage) { return this.json.addLine(`topics/${topic}/chat.jsonl`, message); }

  sessions(topic: string) { return this.json.all(Session, `topics/${topic}/sessions`); }
  session(topic: string, id: string) { return this.json.get(Session, `topics/${topic}/sessions/${id}.json`); }
  saveSession(topic: string, session: Session) { return this.json.put(`topics/${topic}/sessions/${session.id}.json`, session); }

  async studyTimes(topic: string): Promise<StudyTime[]> { return ((await this.json.get(z.array(StudyTime), `topics/${topic}/study-times.json`)) ?? []).sort((a, b) => a.startedAt.localeCompare(b.startedAt)); }
  async saveStudyTime(topic: string, time: StudyTime): Promise<void> { await this.changeStudyTimes(topic, time.id, [time]); }
  async removeStudyTime(topic: string, id: string): Promise<void> { await this.changeStudyTimes(topic, id, []); }
  private changeStudyTimes(topic: string, id: string, instead: StudyTime[]) {
    return this.json.change(z.array(StudyTime), `topics/${topic}/study-times.json`, (old = []) => [...old.filter((time) => time.id !== id), ...instead]);
  }

  async build(topic: string): Promise<BuildStatus> { return (await this.json.get(BuildStatus, `topics/${topic}/build.json`)) ?? { state: "idle", step: "", done: 0, total: 0 }; }
  saveBuild(topic: string, status: BuildStatus) { return this.json.put(`topics/${topic}/build.json`, status); }
}

const retire = <T extends { id: string }>(items: readonly T[], ids: ReadonlySet<string> = new Set()) => items.map((item) => (ids.has(item.id) ? { ...item, retired: true as const } : item));

/** With the file's own ending, so that it opens in other programs too. */
const originalPath = (topic: string, { id, name }: Source) => `topics/${topic}/files/${id}${/\.[A-Za-z0-9]{1,10}$/.exec(name)?.[0].toLowerCase() ?? ""}`;

/** Finds something by the name a model gave it. */
export const byName = <T extends { name: string }>(items: readonly T[], name: string) => items.find((item) => nameKey(item.name) === nameKey(name));
