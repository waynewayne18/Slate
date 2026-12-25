import { describe, expect, it } from "vitest";
import type { Attempt, Card, Outline, Question } from "@slate/shared";
import { nextQuickfire, planSmartSession, planTest, reviewedConcepts, seeded, summarise } from "@slate/engine";

const names = ["a", "b", "c", "d", "e", "f"];
const outline: Outline = { sourceIds: [], categories: [{ id: "one", name: "One", concepts: names.slice(0, 3).map(concept) }, { id: "two", name: "Two", concepts: names.slice(3).map(concept) }] };
function concept(id: string) { return { id, name: id, summary: "" }; }
const question = (conceptId: string, idea: number, variant: number, marks = 4): Question => ({
  id: `${conceptId}${idea}${variant}`, categoryId: "one", conceptId, ideaId: `${conceptId}-${idea}`, idea: "", difficulty: "easy", prompt: "", modelAnswer: "", marks, type: "written", markScheme: [{ point: "p", marks }],
});
const questions = names.flatMap((c) => [0, 1, 2].flatMap((i) => [0, 1].map((v) => question(c, i, v))));
const cards: Card[] = names.map((c) => ({ id: `card-${c}`, conceptId: c, front: "", back: "" }));
const attempt = (questionId: string, score: number, n = 0): Attempt => ({ id: `${questionId}-${n}`, questionId, conceptId: questionId[0]!, mode: "smart", at: new Date(n * 1000).toISOString(), answer: "", awarded: score, max: 1, points: [], feedback: "", modelAnswer: "" });
const plan = (attempts: Attempt[] = [], qs = questions) => planSmartSession({ outline, cards, questions: qs, attempts, random: seeded(1) });
const conceptOf = (id: string) => questions.find((q) => q.id === id)!.conceptId;

describe("smart session", () => {
  it("shows a cycle's cards before its questions", () => {
    const { steps, cycles } = plan();
    for (let c = 1; c <= cycles; c++) {
      const kinds = steps.filter((s) => s.cycle === c).map((s) => s.kind);
      expect(kinds.lastIndexOf("card")).toBeLessThan(kinds.indexOf("question"));
    }
  });
  it("shows only a few cards in each cycle, with some on each of its concepts", () => {
    const many = names.flatMap((c) => Array.from({ length: 5 }, (_, i): Card => ({ id: `${c}${i}`, conceptId: c, front: "", back: "" })));
    const cycles = (each: number) => {
      const { steps } = planSmartSession({ outline, cards: many, questions: names.flatMap((c) => [0, 1, 2].map((idea) => question(c, idea, 0, each))), attempts: [], random: seeded(1) });
      return Map.groupBy(steps.flatMap((s) => (s.kind === "card" ? [s] : [])), (s) => s.cycle).values().map((cards) => cards.map((s) => s.cardId)).toArray();
    };
    // Questions with few marks put four concepts in the first cycle and two in the second.
    expect(cycles(1).map((ids) => ids.map((id) => id[0]).join(""))).toEqual(["abcd", "eeff"]);
    expect(cycles(9).map((ids) => ids.length)).toEqual([4, 4, 4, 4, 4, 4]);
    expect(cycles(9)[0]).toEqual(cycles(9)[0]!.toSorted());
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
  it("saves the questions it doesn't recall yet for later cycles", () => {
    // Only the first cycle's concepts have a question to spare, one each, and two more cycles want two of them.
    const ids = [..."abcdefghijkl"], spare = (id: string) => "abcd".includes(id);
    const big = ids.flatMap((c) => Array.from({ length: spare(c) ? 5 : 4 }, (_, idea) => question(c, idea, 0, 1)));
    const { cycles, steps } = planSmartSession({ outline: { sourceIds: [], categories: [{ id: "one", name: "One", concepts: ids.map(concept) }] }, cards: [], questions: big, attempts: [], random: seeded(1) });
    const recalls = steps.flatMap((s) => (s.kind === "question" && s.purpose === "recall" ? [s.cycle] : []));
    expect(cycles).toBe(3);
    expect(recalls).toEqual([2, 2, 3, 3]);
  });
  it("ends with a question on every concept, and repeats no question", () => {
    const { steps } = plan();
    const asked = steps.flatMap((s) => (s.kind === "question" ? [s] : []));
    expect(asked.filter((s) => s.purpose === "final").map((s) => conceptOf(s.questionId)).sort()).toEqual(names);
    expect(new Set(asked.map((s) => s.questionId)).size).toBe(asked.length);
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
