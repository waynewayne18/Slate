import { SlateError, type Attempt, type Mode, type Progress, type Question, type Session, type SessionMode, type Step } from "@slate/shared";
import { nextQuickfire, planSmartSession, planTest, reviewedConcepts, summarise, TEST_MARKS, type Random } from "@slate/engine";
import { InOrder } from "../in-order.ts";
import { runPool } from "../pool.ts";
import type { GetProvider } from "../ports.ts";
import type { TopicStore } from "../storage/topic-store.ts";
import { mark } from "./marker.ts";

const MARKED_AT_ONCE = 4;
/** An answer sent as the clock runs out still has to travel. */
const GRACE_MS = 10_000;

export class StudyService {
  /** So a double click or a late save can't overwrite a newer state. */
  private readonly changes = new InOrder();
  constructor(private readonly store: TopicStore, private readonly getProvider: GetProvider, private readonly random: Random, private readonly now = () => Date.now()) {}

  /** The unfinished session, if there is one, so work carries over between visits. */
  async current(topic: string, mode: SessionMode): Promise<Session | undefined> {
    return (await this.store.sessions(topic)).filter((s) => s.mode === mode && !s.finishedAt).sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0];
  }

  /** `minutes` puts a clock on a test. Without it there is no limit. */
  async start(topic: string, mode: SessionMode, minutes?: number): Promise<Session> {
    return this.changes.run(`${topic}/${mode}`, async () => {
      const current = await this.current(topic, mode);
      if (current) return current;
      const [outline, cards, questions, attempts] = await Promise.all([this.store.outline(topic), this.store.cards(topic), this.store.questions(topic), this.store.attempts(topic)]);
      const plan = mode === "smart" ? planSmartSession({ outline, cards, questions, attempts, random: this.random }) : { cycles: 1, steps: planTest(outline, questions, TEST_MARKS, this.random) };
      if (!plan.steps.length) throw new SlateError("This topic has no questions yet.", "conflict");
      const startedAt = this.now();
      const session: Session = {
        id: crypto.randomUUID(), mode, startedAt: new Date(startedAt).toISOString(),
        ...(mode === "test" && minutes ? { endsAt: new Date(startedAt + minutes * 60_000).toISOString() } : {}),
        position: 0, answers: {}, attemptIds: [], ...plan,
      };
      await this.store.saveSession(topic, session);
      return session;
    });
  }

  /** Moves a smart session past the step at `position`. With `markNow` false the answer is kept, and `finish` marks it. */
  async advance(topic: string, sessionId: string, position: number, answer?: string, markNow = true): Promise<{ session: Session; attempt?: Attempt }> {
    return this.change(topic, sessionId, async (session) => {
      const step = stepAt(session, position);
      let attempt: Attempt | undefined;
      if (step.kind === "question") {
        if (answer === undefined) throw new SlateError("An answer is needed for this step.", "conflict");
        if (markNow) {
          attempt = await this.answer(topic, step.questionId, answer, session.mode);
          session.attemptIds.push(attempt.id);
        }
        session.answers[step.questionId] = answer;
      }
      session.position += 1;
      return attempt ? { session, attempt } : { session };
    });
  }

  /** Moves a smart session past all the cards that come before its next question. */
  async skipCards(topic: string, sessionId: string, position: number): Promise<Session> {
    return this.change(topic, sessionId, async (session) => {
      for (let step: Step | undefined = stepAt(session, position); step?.kind === "card"; step = session.steps[session.position]) session.position += 1;
      return session;
    });
  }

  /** Keeps what is written on a test paper. Questions can be answered in any order and changed until it is handed in. */
  async saveAnswer(topic: string, sessionId: string, questionId: string, answer: string): Promise<void> {
    await this.change(topic, sessionId, async (session) => {
      if (session.endsAt && this.now() > Date.parse(session.endsAt) + GRACE_MS) throw new SlateError("Time is up.", "conflict");
      if (session.mode !== "test" || !questionIds(session).includes(questionId)) throw new SlateError("That question isn't on this paper.", "conflict");
      session.answers[questionId] = answer;
    });
  }

  /** Marks whatever isn't marked yet and closes the session. If marking stops part way, calling this again does the rest. */
  async finish(topic: string, sessionId: string): Promise<{ session: Session; attempts: Attempt[] }> {
    return this.change(topic, sessionId, async (session) => {
      const own = new Set(session.attemptIds);
      const marked = new Map((await this.store.attempts(topic)).filter((a) => own.has(a.id)).map((a) => [a.questionId, a]));
      const waiting = questionIds(session).filter((id) => !marked.has(id));
      await runPool(waiting.map((id) => async () => {
        const attempt = await this.answer(topic, id, session.answers[id] ?? "", session.mode);
        session.attemptIds.push(attempt.id);
        marked.set(id, attempt);
      }), MARKED_AT_ONCE);
      session.position = session.steps.length;
      session.finishedAt = new Date(this.now()).toISOString();
      return { session, attempts: questionIds(session).map((id) => marked.get(id)!) };
    });
  }

  async quickfire(topic: string): Promise<Question | undefined> {
    const [questions, attempts, sessions] = await Promise.all([this.store.questions(topic), this.store.attempts(topic), this.store.sessions(topic)]);
    return nextQuickfire(questions, attempts, reviewedConcepts(sessions, questions), this.random);
  }

  async answer(topic: string, questionId: string, answer: string, mode: Mode): Promise<Attempt> {
    const question = (await this.store.questions(topic)).find((q) => q.id === questionId);
    if (!question) throw new SlateError("That question no longer exists.", "missing");
    const marks = await mark(question, answer, this.getProvider);
    const attempt: Attempt = { id: crypto.randomUUID(), questionId, conceptId: question.conceptId, mode, at: new Date(this.now()).toISOString(), answer, ...marks };
    await this.store.addAttempt(topic, attempt);
    return attempt;
  }

  async progress(topic: string): Promise<Progress> {
    const [outline, sessions, attempts, questions] = await Promise.all([this.store.outline(topic), this.store.sessions(topic), this.store.attempts(topic), this.store.questions(topic)]);
    return summarise(outline, sessions, attempts, questions);
  }

  /** Saves the session even when `work` fails, so answers that were marked before the failure are kept. */
  private change<T>(topic: string, sessionId: string, work: (session: Session) => Promise<T>): Promise<T> {
    return this.changes.run(sessionId, async () => {
      const session = await this.store.session(topic, sessionId);
      if (!session || session.finishedAt) throw new SlateError("This session is already finished.", "conflict");
      try { return await work(session); } finally { await this.store.saveSession(topic, session); }
    });
  }
}

/** The step a smart session has reached. An old position is refused, so a double click can't skip a step. */
function stepAt(session: Session, position: number): Step {
  const step = session.steps[position];
  if (session.mode !== "smart" || !step || session.position !== position) throw new SlateError("That step is already done.", "conflict");
  return step;
}

const questionIds = (session: Session) => session.steps.flatMap((step) => (step.kind === "question" ? [step.questionId] : []));
