import { describe, expect, it } from "vitest";
import type { Attempt, Card, Outline, Question, Recall, RecallState, Step } from "@snow/shared";
import { dealCards, ideasIn, isDone, isGap, knownFrom, nextQuickfire, nextStep, planSmartSession, planTest, reviewedConcepts, seeded, summarise } from "@snow/engine";

const names = ["a", "b", "c", "d", "e", "f"];
const outline: Outline = { sourceIds: [], categories: [{ id: "one", name: "One", concepts: names.slice(0, 3).map(concept) }, { id: "two", name: "Two", concepts: names.slice(3).map(concept) }] };
function concept(id: string) { return { id, name: id, summary: "" }; }
const question = (conceptId: string, idea: number, variant: number, marks = 4): Question => ({
  id: `${conceptId}${idea}${variant}`, categoryId: "one", conceptId, ideaId: `${conceptId}-${idea}`, idea: "", difficulty: "easy", prompt: "", modelAnswer: "", marks, type: "written", markScheme: [{ point: "p", marks }],
});
const questions = names.flatMap((c) => [0, 1, 2].flatMap((i) => [0, 1].map((v) => question(c, i, v))));
const cards: Card[] = names.map((c) => ({ id: `card-${c}`, conceptId: c, front: "", back: "" }));
const attempt = (questionId: string, score: number, n = 0): Attempt => ({ id: `${questionId}-${n}`, questionId, conceptId: questionId[0]!, mode: "smart", at: new Date(n * 1000).toISOString(), answer: "", awarded: score, max: 1, points: [], feedback: "", modelAnswer: "" });
const plan = (attempts: Attempt[] = [], qs = questions, options: { count?: number; mixed?: boolean } = { count: 18 }) => planSmartSession({ outline, questions: qs, attempts, random: seeded(1), ...options });
const asked = ({ steps }: ReturnType<typeof plan>) => steps.flatMap((s) => (s.kind === "question" ? [s.questionId] : []));
const conceptOf = (id: string) => id[0]!;

describe("smart session", () => {
  it("teaches every idea it asks about before the first question of the cycle where its concept is new", () => {
    const lessons = questions.filter((q) => q.id.endsWith("0")).map((q): Card => ({ id: `lesson-${q.ideaId}`, conceptId: q.conceptId, ideaId: q.ideaId, front: "", back: "" }));
    const { steps, cycles } = plan(), dealt = dealCards(steps, questions, [...cards, ...lessons], seeded(1)), taught = new Set<string>();
    const ideaOf = new Map(questions.map((q) => [q.id, `lesson-${q.ideaId}`]));
    for (const s of dealt) { if (s.kind === "card") taught.add(s.cardId); else expect(taught).toContain(ideaOf.get(s.questionId)); }
    expect(taught).toEqual(new Set(ideasIn(steps, questions).map((idea) => `lesson-${idea}`)));
    expect(dealt.filter((s) => s.kind === "question")).toEqual(steps);
    for (let c = 1; c <= cycles; c++) {
      const kinds = dealt.filter((s) => s.cycle === c).map((s) => s.kind);
      expect(kinds.lastIndexOf("card")).toBeLessThan(kinds.indexOf("question"));
    }
  });
  it("shows a concept's other cards for as long as there are any when an idea has no card of its own", () => {
    const lesson: Card = { id: "lesson", conceptId: "a", ideaId: "a-0", front: "", back: "" }, few = questions.filter((q) => "ab".includes(q.conceptId));
    const shown = dealCards(plan([], few).steps, few, [...cards, lesson], seeded(1)).flatMap((s) => (s.kind === "card" ? [s.cardId] : []));
    expect(shown.toSorted()).toEqual(["card-a", "card-b", "lesson"]);
  });
  it("recalls only concepts from earlier cycles", () => {
    const { steps } = plan();
    const seen = new Set<string>();
    let cycle = 0, before = new Set<string>(), recalls = 0;
    for (const s of steps) {
      if (s.cycle !== cycle) { before = new Set(seen); cycle = s.cycle; }
      if (s.kind !== "question") continue;
      if (s.purpose === "recall") { recalls++; expect(before).toContain(conceptOf(s.questionId)); }
      seen.add(conceptOf(s.questionId));
    }
    expect(recalls).toBeGreaterThan(0);
  });
  it("recalls two questions in every later cycle, and always leaves a concept something new", () => {
    const ids = [..."abcdefghijkl"], big = ids.flatMap((c) => [0, 1, 2, 3].map((idea) => question(c, idea, 0, 1)));
    const { cycles, steps } = planSmartSession({ outline: { sourceIds: [], categories: [{ id: "one", name: "One", concepts: ids.map(concept) }] }, questions: big, attempts: [], random: seeded(1), count: 48 });
    const of = (purpose: string) => steps.flatMap((s) => (s.kind === "question" && s.purpose === purpose ? [s] : []));
    expect(cycles).toBe(3);
    expect(of("recall").map((s) => s.cycle)).toEqual([2, 2, 3, 3]);
    expect(new Set(of("new").map((s) => s.questionId[0]))).toEqual(new Set(ids));
  });
  it("ends with a question on every concept when there is room, and repeats no question", () => {
    const all = plan([], questions, { count: 36 });
    expect(all.steps.flatMap((s) => (s.kind === "question" && s.purpose === "final" ? [conceptOf(s.questionId)] : [])).sort()).toEqual(names);
    expect(new Set(asked(all)).size).toBe(36);
  });
  it.each([1, 2, 5, 10, 20, 35, 36, 500])("asks exactly %i questions, or all there are", (count) => expect(new Set(asked(plan([], questions, { count }))).size).toBe(Math.min(count, 36)));
  it("asks several questions on a few concepts and not one on each", () => {
    expect(new Set(asked(plan([], questions, { count: 6 })).map(conceptOf)).size).toBe(2);
  });
  it("works through the topic from session to session, and comes back to what gained new questions", () => {
    const first = asked(plan([], questions, { count: 6 })), done = first.map((id, n) => attempt(id, 1, n));
    const second = asked(plan(done, questions, { count: 6 }));
    expect(second.map(conceptOf).filter((c) => first.map(conceptOf).includes(c))).toEqual([]);
    const everything = questions.map((q, n) => attempt(q.id, 1, n)), added = { ...question("d", 7, 0), id: "d-new" };
    expect(asked(planSmartSession({ outline, questions: [...questions, added], attempts: everything, random: seeded(1), count: 3 }))).toContain("d-new");
  });
  it("takes everything in another order when mixed", () => {
    const usual = asked(plan([], questions, { count: 36 })), mixed = asked(plan([], questions, { count: 36, mixed: true }));
    expect(mixed).not.toEqual(usual);
    expect(mixed.toSorted()).toEqual(usual.toSorted());
  });
  describe("after the student wrote down what they know", () => {
    const wrote = (states: Record<string, RecallState>, missed: string[] = []): Recall => ({ id: "r", at: new Date(5000).toISOString(), text: "", concepts: Object.entries(states).map(([conceptId, state]) => ({ conceptId, state, note: "", missed })) });
    const levels = questions.map((q): Question => ({ ...q, difficulty: q.id.endsWith("0") ? "easy" : "hard" }));
    const after = (recall: Recall, attempts: Attempt[] = [], count = 4) => asked(planSmartSession({ outline, questions: levels, attempts, recalls: [recall], random: seeded(1), count }));
    it("begins with what they mixed up or left out", () => {
      expect(conceptOf(after(wrote({ a: "solid", b: "solid", c: "solid", d: "solid", e: "missing", f: "solid" }))[0]!)).toBe("e");
      expect(conceptOf(after(wrote({ a: "missing", f: "wrong" }))[0]!)).toBe("f");
    });
    it("asks about the ideas that were missing first, and easy questions before hard ones", () => {
      expect(after(wrote({ e: "missing" }, ["e-2"]), [], 1)).toEqual(["e20"]);
      expect(after(wrote({ a: "solid", b: "solid", c: "solid", d: "solid", e: "solid", f: "solid" }), [], 1)[0]).toMatch(/1$/);
    });
    it("goes by the answers again once there are three newer ones", () => {
      const recall = wrote({ e: "wrong" }), newer = [6, 7, 8].map((n) => attempt("e00", 1, n));
      expect(isGap(knownFrom([recall], newer.slice(1)), "e")).toBe(true);
      expect(knownFrom([recall], newer).size).toBe(0);
    });
    it("goes by the newest text about a concept", () => {
      const first = wrote({ a: "missing", b: "missing" }), second = { ...wrote({ a: "solid" }), at: new Date(9000).toISOString() };
      const known = knownFrom([second, first], []);
      expect([isGap(known, "a"), isGap(known, "b"), isGap(known, "c")]).toEqual([false, true, false]);
    });
  });
  it("uses more cycles for more material", () => {
    expect(plan().cycles).toBeGreaterThan(plan([], questions.filter((q) => "ab".includes(q.conceptId))).cycles);
  });
  it("prefers variations that haven't been answered", () => {
    const done = questions.filter((q) => q.id.endsWith("0")).map((q) => attempt(q.id, 1));
    const fresh = plan(done).steps.flatMap((s) => (s.kind === "question" && s.purpose === "final" ? [s.questionId] : []));
    expect(fresh.every((id) => id.endsWith("1"))).toBe(true);
  });
  it("copes with an empty topic", () => expect(plan([], [])).toEqual({ cycles: 0, steps: [] }));
});

describe("a session in any order", () => {
  const step = (id: string): Step => (id.startsWith("c") ? { kind: "card", cycle: 1, cardId: id } : { kind: "question", cycle: 1, questionId: id, purpose: "new" });
  const steps = ["c1", "c2", "q1", "q2", "c3", "q3"].map(step);
  const session = (position: number, ...answered: string[]) => ({ steps, position, answers: Object.fromEntries(answered.map((id) => [id, ""])) });
  it("goes on to what is left, then back to what was skipped, then ends", () => {
    expect(nextStep(session(0), 0)).toBe(1);
    expect(nextStep(session(5, "q3"), 5)).toBe(0);
    expect(nextStep(session(5, "q1", "q3"), 5)).toBe(3);
    expect(nextStep(session(3, "q1", "q2", "q3"), 3)).toBe(6);
  });
  it("counts cards as done from the moment their questions begin", () => {
    const done = (s: ReturnType<typeof session>) => steps.map((_, i) => Number(isDone(s, i))).join("");
    expect([done(session(0)), done(session(1)), done(session(2)), done(session(5, "q1")), done(session(6, "q1", "q2", "q3"))]).toEqual(["000000", "100000", "110000", "111010", "111111"]);
  });
});

describe("quickfire", () => {
  it("asks only about reviewed concepts and favours weak ones", () => {
    const attempts = [...Array(6)].flatMap((_, n) => [attempt("a00", 0, n * 2), attempt("b00", 1, n * 2 + 1)]);
    const random = seeded(3);
    const counts: Record<string, number> = {};
    for (let i = 0; i < 2000; i++) { const c = nextQuickfire(questions, attempts, new Set(["a", "b"]), random)!.conceptId; counts[c] = (counts[c] ?? 0) + 1; }
    expect(Object.keys(counts).sort()).toEqual(["a", "b"]);
    expect(counts.a!).toBeGreaterThan(counts.b! * 2);
  });
  it("never runs dry with one question, and returns nothing before any review", () => {
    expect(nextQuickfire([questions[0]!], [attempt("a00", 1)], new Set(["a"]), seeded(1))?.id).toBe("a00");
    expect(nextQuickfire(questions, [], new Set(), seeded(1))).toBeUndefined();
    expect(nextQuickfire(questions, [], "all", seeded(1))).toBeDefined();
  });
});

it("a test covers every concept and repeats no idea", () => {
  const ids = planTest(outline, questions, 30, seeded(2)).flatMap((s) => (s.kind === "question" ? [s.questionId] : []));
  expect(new Set(ids.map(conceptOf))).toEqual(new Set(names));
  expect(new Set(ids.map((id) => questions.find((q) => q.id === id)!.ideaId)).size).toBe(ids.length);
  expect(ids.length * 4).toBeGreaterThanOrEqual(30);
});

it("progress counts coverage from smart sessions only", () => {
  const smart = attempt("a00", 1), quick = { ...attempt("b00", 0), mode: "quickfire" as const };
  const session = { id: "s", mode: "smart" as const, startedAt: "", cycles: 1, steps: [], position: 1, answers: { a00: "0" }, attemptIds: [smart.id] };
  expect(reviewedConcepts([session], questions)).toEqual(new Set(["a"]));
  expect(summarise(outline, [session], [smart, quick], questions)).toMatchObject({ answered: 2, fullMarks: 1, coverage: { covered: 1, total: 6 } });
});
