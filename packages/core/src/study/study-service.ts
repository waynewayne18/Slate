import { inUse, SnowError, type Attempt, type Mode, type Progress, type Question, type QuickfireFrom, type Session, type SessionMode, type SessionOptions, type Step } from "@snow/shared";
import { dealCards, ideasIn, nextQuickfire, nextStep, planSmartSession, planTest, reviewedConcepts, summarise, TEST_MARKS, type Random } from "@snow/engine";
import { InOrder } from "../in-order.ts";
import { runPool } from "../pool.ts";
import type { GetProvider } from "../ports.ts";
import type { TopicStore } from "../storage/topic-store.ts";
import { writeLessons } from "./lessons.ts";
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

  async start(topic: string, mode: SessionMode, { minutes, questions: amount, restart = false }: SessionOptions = {}): Promise<Session> {
    return this.changes.run(`${topic}/${mode}`, async () => {
      const current = await this.current(topic, mode);
      if (current && !restart) return current;
      const [outline, questions, attempts, recalls] = await Promise.all([this.store.outline(topic), this.store.questions(topic).then(inUse), this.store.attempts(topic), this.store.recalls(topic)]);
      const plan = mode === "smart" ? planSmartSession({ outline, questions, attempts, recalls, random: this.random, mixed: restart, ...(amount ? { count: amount === "all" ? questions.length : amount } : {}) }) : { cycles: 1, steps: planTest(outline, questions, TEST_MARKS, this.random) };
      if (!plan.steps.length) throw new SnowError("This topic has no questions yet.", "conflict");
      if (mode === "smart") {
        // Without its own cards a session is harder but still works, so it never waits for an AI that can't be reached.
        await writeLessons(this.store, this.getProvider, topic, ideasIn(plan.steps, questions), questions).catch(() => undefined);
        plan.steps = dealCards(plan.steps, questions, inUse(await this.store.cards(topic)), this.random);
      }
      if (current) await this.leave(topic, current.id);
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

  /** Closes a session before its end. What was marked stays as it is, and nothing else gets a mark. */
  private leave(topic: string, sessionId: string): Promise<void> {
    return this.change(topic, sessionId, async (session) => {
      const marked = await this.marksOf(topic, session);
      session.steps = session.steps.filter((step) => step.kind === "question" && marked.has(step.questionId));
      session.position = session.steps.length;
      session.finishedAt = new Date(this.now()).toISOString();
    });
  }

  /** Finishes the step at `position` and moves on to the next that isn't done. With `markNow` false the answer is kept, and `finish` marks it. */
  async advance(topic: string, sessionId: string, position: number, answer?: string, markNow = true): Promise<{ session: Session; attempt?: Attempt }> {
    return this.change(topic, sessionId, async (session) => {
      const step = stepAt(session, position);
      let attempt: Attempt | undefined;
      if (step.kind === "question") {
        if (answer === undefined) throw new SnowError("An answer is needed for this step.", "conflict");
        if (markNow) {
          attempt = await this.answer(topic, step.questionId, answer, session.mode);
          session.attemptIds.push(attempt.id);
        }
        session.answers[step.questionId] = answer;
      }
      session.position = nextStep(session, position);
      return attempt ? { session, attempt } : { session };
    });
  }

  /** Moves a smart session to any step. An answer that waits for its mark can still be changed, and one that has been marked can't. */
  async goTo(topic: string, sessionId: string, position: number): Promise<Session> {
    return this.change(topic, sessionId, async (session) => {
      const step = session.steps[position];
      if (session.mode !== "smart" || !step) throw new SnowError("That step isn't in this session.", "conflict");
      if (step.kind === "question" && (await this.marksOf(topic, session)).has(step.questionId)) throw new SnowError("That question is already marked.", "conflict");
      session.position = position;
      return session;
    });
  }

  /** Keeps what is written on a test paper. Questions can be answered in any order and changed until it is handed in. */
  async saveAnswer(topic: string, sessionId: string, questionId: string, answer: string): Promise<void> {
    await this.change(topic, sessionId, async (session) => {
      if (session.endsAt && this.now() > Date.parse(session.endsAt) + GRACE_MS) throw new SnowError("Time is up.", "conflict");
      if (session.mode !== "test" || !questionIds(session).includes(questionId)) throw new SnowError("That question isn't on this paper.", "conflict");
      session.answers[questionId] = answer;
    });
  }

  /** Marks whatever isn't marked yet and closes the session. If marking stops part way, calling this again does the rest. */
  async finish(topic: string, sessionId: string): Promise<{ session: Session; attempts: Attempt[] }> {
    return this.change(topic, sessionId, async (session) => {
      const marked = await this.marksOf(topic, session);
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

  async quickfire(topic: string, from: QuickfireFrom): Promise<Question | undefined> {
    const [questions, attempts, sessions] = await Promise.all([this.store.questions(topic), this.store.attempts(topic), this.store.sessions(topic)]);
    return nextQuickfire(inUse(questions), attempts, from === "all" ? from : reviewedConcepts(sessions, questions), this.random);
  }

  async answer(topic: string, questionId: string, answer: string, mode: Mode): Promise<Attempt> {
    const question = (await this.store.questions(topic)).find((q) => q.id === questionId);
    if (!question) throw new SnowError("That question no longer exists.", "missing");
    const marks = await mark(question, answer, this.getProvider);
    const attempt: Attempt = { id: crypto.randomUUID(), questionId, conceptId: question.conceptId, mode, at: new Date(this.now()).toISOString(), answer, ...marks };
    await this.store.addAttempt(topic, attempt);
    return attempt;
  }

  async progress(topic: string): Promise<Progress> {
    const [outline, sessions, attempts, questions] = await Promise.all([this.store.outline(topic), this.store.sessions(topic), this.store.attempts(topic), this.store.questions(topic)]);
    return summarise(outline, sessions, attempts, questions);
  }

  /** The marks a session has given so far, by question. */
  private async marksOf(topic: string, { attemptIds }: Session): Promise<Map<string, Attempt>> {
    const own = new Set(attemptIds);
    return new Map((await this.store.attempts(topic)).filter((a) => own.has(a.id)).map((a) => [a.questionId, a]));
  }

  /** Saves the session even when `work` fails, so answers that were marked before the failure are kept. */
  private change<T>(topic: string, sessionId: string, work: (session: Session) => Promise<T>): Promise<T> {
    return this.changes.run(sessionId, async () => {
      const session = await this.store.session(topic, sessionId);
      if (!session || session.finishedAt) throw new SnowError("This session is already finished.", "conflict");
      try { return await work(session); } finally { await this.store.saveSession(topic, session); }
    });
  }
}

/** The step a smart session has reached. An old position is refused, so a double click can't skip a step. */
function stepAt(session: Session, position: number): Step {
  const step = session.steps[position];
  if (session.mode !== "smart" || !step || session.position !== position) throw new SnowError("That step is already done.", "conflict");
  return step;
}

const questionIds = (session: Session) => session.steps.flatMap((step) => (step.kind === "question" ? [step.questionId] : []));
