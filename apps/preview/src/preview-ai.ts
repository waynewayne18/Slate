import type { z } from "zod";
import type { AiProvider, AiRequest, TextRequest } from "@snow/core";
import { SnowError, TUTOR } from "@snow/shared";
import { isTrick, patternIn, plan, problemsIn } from "./agent.ts";
import { mark, type Scheme } from "./marking.ts";
import { inWords, type Idea, type Picture, type Sample, type SampleCategory, type SampleConcept, type SampleQuestion } from "./sample.ts";
import { replyTo } from "./tutor-replies.ts";

/** How long the pretend AI takes, in ms. A build gets its first parts at once and then one at a time. */
export interface Pace { mark: number; word: number; questions: number; part: number; partsAtOnce: number }
const INSTANT: Pace = { mark: 0, word: 0, questions: 0, part: 0, partsAtOnce: Infinity };
const wait = (ms: number) => ms ? new Promise((done) => setTimeout(done, ms)) : undefined;

/** How the core's prompts say that a student asked for more, that there are questions or cards already, that it isn't clear yet what new material is, and what a student wants to change. */
const ASKED = "The student asked for this in particular: ", MORE_QUESTIONS = "The student already has questions on the ideas below", MORE_CARDS = "The student already has the cards below", UNKNOWN = "A student has just added this material", TEACH = "Write one teaching card for each idea", CHECK = "Check these instructions line by line", CHANGE = "A student asks: ", REVIEW = "Check the questions below", RECALL = "Compare what a student remembers", PATTERN = "Look for a pattern in these ratings", AGAIN = "What you write takes the place of an older set";
const DOUBT = { unsure: true, question: "The preview has no AI, so it can't tell what this is. In the app, your AI asks only when it isn't sure. Which of these is closest?", guesses: ["Revision for an exam", "Notes from a lecture", "A project I'm working on"] };

/** Stands in for an AI. It hands over the samples when the app asks for content, marks by matching words, and chats from the sample notes. */
export class PreviewAi implements AiProvider {
  pace = INSTANT;
  private queue: Promise<unknown> = Promise.resolve();
  private readonly categories: SampleCategory[];
  private readonly patterns: Map<string, RegExp | undefined>;
  constructor(private readonly samples: Sample[]) {
    this.categories = samples.flatMap((s) => s.categories);
    const questions = this.categories.flatMap((c) => c.concepts).flatMap((x) => [...x.ideas, ...(x.spare ?? [])]).flatMap((i) => i.questions);
    this.patterns = new Map(questions.flatMap((q) => "points" in q ? q.points.map(([point, , pattern]) => [point, pattern] as const) : []));
  }

  /** Each schema takes the fields it knows and drops the rest, so one object can answer every kind of request. */
  async generate<T extends z.ZodType>({ schema, prompt, material = "" }: AiRequest & { schema: T }): Promise<z.infer<T>> {
    if (prompt.startsWith("{")) return schema.parse(await this.marks(JSON.parse(prompt) as Scheme));
    if (prompt.startsWith(UNKNOWN)) return schema.parse(DOUBT);
    if (prompt.startsWith(TEACH)) return schema.parse({ lessons: this.lessons(prompt) });
    if (prompt.startsWith(CHECK)) return schema.parse({ problems: problemsIn(JSON.parse(prompt.split("\n\n")[1]!) as string) });
    if (prompt.startsWith(CHANGE)) return schema.parse(plan(JSON.parse(prompt.slice(CHANGE.length).split("\n")[0]!) as string));
    // The samples were checked by hand.
    if (prompt.startsWith(REVIEW)) return schema.parse({ weak: [] });
    if (prompt.startsWith(RECALL)) { await wait(this.pace.mark); return schema.parse({ concepts: this.recalled(prompt) }); }
    if (prompt.startsWith(PATTERN)) return schema.parse(patternIn(prompt));
    const category = this.about(prompt)[0];
    if (!category) return schema.parse({ categories: this.outline(material) });
    const concepts = category.concepts.filter((x) => prompt.includes(line(x))), ideas = newIdeas(category.name, concepts, prompt);
    await this.nextPart(prompt);
    return schema.parse({ ideas, cards: prompt.includes(MORE_CARDS) ? ideas.flatMap(toCards) : concepts.flatMap((x) => x.cards.map(([front, back]) => ({ concept: x.name, front, back }))), ...notesOf(category) });
  }

  async text({ system, prompt, web, onText }: TextRequest): Promise<string> {
    if (web) return this.about(prompt).flatMap(links).join("\n");
    const [before = "", said = ""] = prompt.replace(`\n\nReply as ${TUTOR}.`, "").split(/(?:^|\n\n)Student: (?![\s\S]*\n\nStudent: )/);
    const reply = isTrick(said) ? "TRICK" : replyTo(this.samples.find((s) => s.categories.some((c) => system.includes(c.name))), said, before);
    for (const word of reply.match(/\s*\S+\s*/g) ?? []) { await wait(this.pace.word); onText?.(word); }
    return reply;
  }

  private about = (prompt: string) => this.categories.filter((c) => c.concepts.some((x) => prompt.includes(line(x))));
  /** The samples hold no teaching cards, so the notes of the idea's concept teach it. */
  private lessons(prompt: string) {
    const concepts = this.categories.flatMap((c) => c.concepts);
    return [...prompt.matchAll(/<idea number="(\d+)">\n(.+)/g)].flatMap(([, number, idea]) => {
      const concept = concepts.find((x) => [...x.ideas, ...(x.spare ?? [])].some((i) => i.idea === idea));
      return concept ? [{ idea: Number(number), front: `Explain ${idea}.`, back: explain(concept, idea!) }] : [];
    });
  }
  /** Counts the words that a text and a concept's notes have in common, so it can find gaps but not mistakes. */
  private recalled(prompt: string) {
    const said = words(JSON.parse(prompt.slice(prompt.lastIndexOf("\n") + 1)) as string), concepts = this.categories.flatMap((c) => c.concepts);
    const has = (text: string) => [...words(text)].filter((word) => said.has(word)).length;
    return [...prompt.matchAll(/^(\d+)\. (.+?): (.+)((?:\n {3}idea .+)*)/gm)].map(([, number, name, summary, ideas]) => {
      const concept = concepts.find((x) => x.name === name), shared = has(`${name} ${summary} ${concept?.notes.map(inWords).join(" ") ?? ""}`);
      const missed = [...ideas!.matchAll(/idea (\d+): (.+)/g)].flatMap(([, n, idea]) => (has(idea!) < 2 ? [Number(n)] : []));
      const state = shared >= 12 ? "solid" : shared >= 4 || has(name!) ? "partly" : "missing";
      return { number: Number(number), state, missed, note: state === "solid" ? "" : state === "partly" ? `You have part of this. Still missing: ${concept?.cards[0]?.[1] ?? summary}` : summary! };
    });
  }
  private outline(material: string) {
    const found = this.categories.filter((c) => material.includes(JSON.stringify(c.source)));
    if (!found.length) throw new SnowError("The preview has no AI, so it can't prepare new material. In the app, your AI would now turn this into questions, flashcards and notes.", "unavailable");
    return found.map(({ name, concepts }) => ({ name, concepts: concepts.map((c) => ({ name: c.name, summary: c.summary })) }));
  }
  private async marks(scheme: Scheme) {
    await wait(this.pace.mark);
    return mark(scheme, (point) => this.patterns.get(point));
  }
  private async nextPart(prompt: string): Promise<void> {
    if ([ASKED, MORE_QUESTIONS, MORE_CARDS].some((part) => prompt.includes(part))) return void await wait(this.pace.questions);
    if (this.pace.partsAtOnce-- <= 0) await (this.queue = this.queue.then(() => wait(this.pace.part)));
  }
}

const line = (concept: SampleConcept) => `- ${concept.name}: ${concept.summary}`;

/** What the question bank doesn't have yet. The spare ideas wait until the student asks for more, on one concept or on the whole category. */
function newIdeas(category: string, concepts: SampleConcept[], prompt: string) {
  const request = prompt.split(ASKED)[1] ?? "";
  const isNew = ({ idea }: Idea) => prompt.includes(AGAIN) || !prompt.includes(`\n- ${idea}`);
  const pick = (from: SampleConcept[], ideasOf: (concept: SampleConcept) => Idea[]) => from.flatMap((x) => ideasOf(x).map(({ idea, questions }) => ({ concept: x.name, idea, variants: questions.map(toVariant) })));

  const first = pick(concepts, (x) => x.ideas.filter(isNew));
  if (first.length) return first;
  const named = concepts.filter((x) => request.toLowerCase().includes(x.name.toLowerCase()));
  const spare = pick(named.length ? named : concepts, (x) => (x.spare ?? []).filter(isNew));
  if (!spare.length) throw new SnowError(`The preview has nothing more on ${named[0]?.name ?? category}. In the app, your AI writes new ones.`, "unavailable");
  return spare;
}

function toFigure(picture?: Picture) {
  if (!picture) return { kind: "none", value: "", alt: "" };
  return "svg" in picture ? { kind: "svg", value: picture.svg, alt: picture.alt } : { kind: "photo", value: picture.photo, alt: picture.alt };
}
const toVariant = (q: SampleQuestion) => ({
  difficulty: "medium", prompt: q.ask, figure: toFigure(q.figure),
  ...("points" in q ? { type: "written", options: [], answerIndex: -1, markScheme: q.points.map(([point, marks]) => ({ point, marks })), modelAnswer: q.model }
    : { type: "mcq", options: [q.right, ...q.wrong], answerIndex: 0, markScheme: [], modelAnswer: q.why }),
});
/** The samples hold no spare cards, so a student who asks for more gets a question on each idea as a card. */
const toCards = ({ concept, variants }: ReturnType<typeof newIdeas>[number]) => variants.filter((q) => q.type === "mcq" && !/\b(these|following)\b/i.test(q.prompt)).slice(0, 1).map((q) => ({ concept, front: q.prompt, back: q.options[0]! }));
const words = (text: string) => new Set(text.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu));
/** The part of a concept's notes that says most about one idea, then the reasons behind its answers. */
function explain({ notes, ideas, spare = [] }: SampleConcept, idea: string): string {
  const questions = [...ideas, ...spare].filter((i) => i.idea === idea).flatMap((i) => i.questions);
  const reasons = questions.map((q) => ("points" in q ? q.model : q.why)), asked = words(reasons.join(" "));
  const parts = notes.flatMap((b) => (b.kind === "added" || b.kind === "code" || b.kind === "table" || b.kind === "figure" ? [] : ["items" in b ? b.items.join("\n\n") : b.text]));
  const shared = (text: string) => [...words(text)].filter((word) => asked.has(word)).length;
  return [...parts.toSorted((a, b) => shared(b) - shared(a)).slice(0, 1), ...new Set(reasons.slice(0, 2))].join("\n\n");
}
const EMPTY = { text: "", items: [], rows: [], alt: "", sourceTitle: "", sourceUrl: "" };
const allNotes = (c: SampleCategory) => [...(c.intro ?? []), ...c.concepts.flatMap((x) => x.notes)];
const notesOf = (c: SampleCategory) => ({ blocks: [...(c.intro ?? []), ...c.concepts.flatMap((x) => [{ kind: "heading" as const, text: x.name }, ...x.notes])].map((block) => ({ ...EMPTY, ...block, ...(block.kind === "figure" ? { text: block.svg } : {}) })), related: c.related.map((r) => ({ ...EMPTY, ...r })) });
const links = (c: SampleCategory) => [...allNotes(c).flatMap((b) => b.kind === "added" ? [b] : []), ...c.related].flatMap((r) => r.sourceUrl ? [`${r.sourceTitle} ${r.sourceUrl}`] : []);
