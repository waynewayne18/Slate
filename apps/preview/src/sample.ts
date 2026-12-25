import type { NoteBlock, NoteSection, Question } from "@slate/shared";
import { TopicStore, type Files } from "@slate/core";

type Marks = [point: string, marks: number][];
type SampleQuestion = { ask: string; answer: string; figure?: Question["figure"] } & ({ options: string[]; right: number } | { marks: Marks });
export interface Sample {
  name: string;
  sources: { name: string; text: string }[];
  categories: {
    name: string;
    concepts: { name: string; summary: string; cards: [front: string, back: string][]; ideas: { idea: string; questions: SampleQuestion[] }[] }[];
    notes: NoteBlock[];
    related: NoteSection["related"];
  }[];
}

/** Files a hand-written topic the way the real app files a generated one. Returns its id. */
export async function addSample(files: Files, sample: Sample): Promise<string> {
  const store = new TopicStore(files);
  const topic = (await store.createTopic(sample.name)).id;
  const sources = [];
  for (const s of sample.sources) sources.push(await store.addSource(topic, s.name, s.text));
  const key = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-");
  const categories = sample.categories.map((c) => ({ id: key(c.name), name: c.name, concepts: c.concepts.map((x) => ({ id: key(x.name), name: x.name, summary: x.summary })) }));
  await store.saveOutline(topic, { categories, sourceIds: sources.map((s) => s.id) });
  for (const c of sample.categories) {
    const categoryId = key(c.name);
    await store.addCards(topic, categoryId, c.concepts.flatMap((x) => x.cards.map(([front, back], i) => ({ id: `${key(x.name)}-${i}`, conceptId: key(x.name), front, back }))));
    await store.saveNotes(topic, { categoryId, title: c.name, conceptIds: c.concepts.map((x) => key(x.name)), blocks: c.notes, related: c.related });
    await store.addQuestions(topic, c.concepts.flatMap((x) => x.ideas.flatMap((idea, i) => idea.questions.map((q, n): Question => {
      const base = { id: `${key(x.name)}-${i}-${n}`, categoryId, conceptId: key(x.name), ideaId: `${key(x.name)}-${i}`, idea: idea.idea, difficulty: "medium" as const, prompt: q.ask, modelAnswer: q.answer, ...(q.figure ? { figure: q.figure } : {}) };
      return "options" in q ? { ...base, type: "mcq", marks: 1, options: q.options, answerIndex: q.right } : { ...base, type: "written", marks: q.marks.reduce((sum, [, m]) => sum + m, 0), markScheme: q.marks.map(([point, marks]) => ({ point, marks })) };
    }))));
  }
  await store.saveBuild(topic, { state: "done", step: "Ready", done: 1, total: 1, gaps: [] });
  return topic;
}
