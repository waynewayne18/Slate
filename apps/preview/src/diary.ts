import type { Api, OpenQuestion, Session, StudyTime } from "@slate/shared";
import type { Random } from "@slate/engine";
import type { Sample, SampleQuestion } from "./sample.ts";

/** What a student did with a topic on one day. `smart` is how many steps they got through, and a number after `test` puts a clock on it. */
export type Entry = { daysAgo: number; time: string } & ({ add: string[] } | { smart: "all" | number } | { quickfire: number } | { test: "untimed" | number } | { ask: string[] });

interface Clock { now(): number; set(time: number): void; pass(ms: number): void }
interface Player { api: Api; clock: Clock; random: Random; /** Adds the material for these categories and waits until it is prepared. */ add(categories: string[]): Promise<void> }

/** Plays a diary through the real app, so sessions, marks and progress are all its own work. Only the clock and the answers are ours. */
export async function playDiary({ api, clock, random, add }: Player, topic: string, { categories, diary = [], struggles = [] }: Sample): Promise<void> {
  const prepared = new Map(categories.flatMap((c) => c.concepts.flatMap((concept) => concept.ideas.flatMap((i) => i.questions.map((question) => [question.ask, { question, hard: struggles.includes(concept.name) }] as const)))));
  let skill = 0;
  const answer = (open: OpenQuestion) => {
    clock.pass(20_000 + random() * 40_000 * open.marks);
    const { question, hard } = prepared.get(open.prompt)!;
    return write(question, open, hard ? skill * 0.4 : skill, random);
  };
  const run = async (session: Session, open: Map<string, OpenQuestion>, stop: number) => {
    for (let position = session.position; position < Math.min(stop, session.steps.length); position++) {
      const step = session.steps[position]!;
      if (step.kind === "card") clock.pass(4_000 + random() * 9_000);
      await api.advance(topic, session.id, position, step.kind === "question" ? answer(open.get(step.questionId)!) : undefined);
    }
  };
  /** The student had a clock on: a timer for so many minutes, or the stopwatch. */
  const timed = async (kind: StudyTime["kind"], started: number, minutes?: number) => {
    const seconds = Math.round((clock.now() - started) / 1000), length = minutes && minutes * 60;
    await api.saveStudyTime(topic, { id: `diary-${started}`, kind, startedAt: new Date(started).toISOString(), seconds: Math.min(seconds, length ?? Infinity), ...(length ? { length } : {}) });
  };

  for (const entry of diary) {
    // Two weeks of work take the student from 0.5 to 0.9.
    skill = 0.9 - entry.daysAgo * 0.03;
    clock.set(timeOf(entry));
    if ("add" in entry) { await add(entry.add); continue; }
    if ("ask" in entry) { for (const text of entry.ask) { clock.pass(60_000); await api.ask(topic, text); } continue; }
    if ("quickfire" in entry) {
      const started = clock.now();
      for (let i = 0; i < entry.quickfire; i++) { const question = (await api.quickfire(topic, "covered"))!; await api.answerQuickfire(topic, question.id, answer(question)); }
      await timed("timer", started, 30);
      continue;
    }
    const open = new Map((await api.questions(topic)).map((q) => [q.id, q]));
    if ("smart" in entry) {
      const started = clock.now(), session = await api.startSession(topic, "smart", { questions: 40 });
      await run(session, open, entry.smart === "all" ? Infinity : entry.smart);
      if (entry.smart === "all") await api.finishSession(topic, session.id);
      await timed("stopwatch", started);
      continue;
    }
    const session = await api.startSession(topic, "test", entry.test === "untimed" ? {} : { minutes: entry.test });
    for (const step of session.steps) if (step.kind === "question") await api.saveAnswer(topic, session.id, step.questionId, answer(open.get(step.questionId)!));
    await api.finishSession(topic, session.id);
  }
}

/** `skill` is how often the student knows the answer. Otherwise they half know it, pick a wrong option or, now and then, leave a blank. */
function write(question: SampleQuestion, open: OpenQuestion, skill: number, random: Random): string {
  const roll = random(), knows = roll < skill;
  if ("points" in question) return knows ? question.good : roll > 0.95 ? "" : question.weak;
  return String(open.options!.indexOf(knows ? question.right : question.wrong[Math.floor(random() * question.wrong.length)]!));
}

function timeOf({ daysAgo, time }: Entry): number {
  const [hours, minutes] = time.split(":").map(Number) as [number, number], day = new Date();
  day.setDate(day.getDate() - daysAgo);
  return day.setHours(hours, minutes, 0, 0);
}
