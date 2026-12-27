import { expect, it } from "vitest";
import type { Attempt, Mode, Session } from "@slate/shared";
import { masteryByConcept } from "@slate/engine";
import { standing, tally, toWorkOn } from "../src/features/progress/standing.ts";
import { pastOf } from "../src/ui/question/marks.ts";

const attempt = (awarded: number, max: number, mode: Mode = "smart", n = 0): Attempt => ({ id: `${mode}${n}`, questionId: "q", conceptId: "c", mode, at: new Date(n * 1000).toISOString(), answer: "", awarded, max, points: [], feedback: "", modelAnswer: "" });
/** The word after these marks out of 4, as the engine would score them. */
const after = (...marks: number[]) => standing({ id: "c", name: "", reviewed: true, answered: marks.length, mastery: masteryByConcept(marks.map((m, n) => attempt(m, 4, "smart", n))).get("c") ?? 0 });

it("takes more than one good answer to be strong, and one bad one to need work", () => {
  expect([after(4), after(4, 4), after(0), after(2), after(4, 4, 0), after(0, 4, 4)]).toEqual(["Getting there", "Strong", "Weak", "Getting there", "Getting there", "Getting there"]);
});
it("tells an answer that waits for its mark from no answer", () => {
  expect(after()).toBe("Not marked yet");
  expect(standing({ id: "c", name: "", reviewed: false, answered: 0, mastery: 0 })).toBe("Not started");
});
it("puts the weakest first and leaves out what is strong or untried", () => {
  const concept = (id: string, mastery: number, answered = 1) => ({ id, name: id, reviewed: true, answered, mastery });
  expect(toWorkOn({ categories: [{ id: "a", name: "", concepts: [concept("fair", 0.6), concept("strong", 0.9)] }, { id: "b", name: "", concepts: [concept("untried", 0, 0), concept("weak", 0.1)] }] }).map((c) => c.id)).toEqual(["weak", "fair"]);
});
it("adds up answers, full marks and marks for each way of studying", () => {
  expect(tally([attempt(3, 4), attempt(1, 1), attempt(0, 2, "test")]).map((t) => [t.label, t.answered, t.full, t.awarded, t.max])).toEqual([["Smart questions", 2, 1, 4, 5], ["Quickfire", 0, 0, 0, 0], ["Tests", 1, 0, 0, 2], ["All together", 3, 1, 4, 7]]);
});
it("lists only tests that were marked, newest first", () => {
  const session = (id: string, mode: Session["mode"], finishedAt?: string): Session => ({ id, mode, startedAt: "2026-01-01T00:00:00Z", ...(finishedAt ? { finishedAt } : {}), cycles: 1, steps: [], position: 0, answers: {}, attemptIds: id === "left" ? [] : ["a"] });
  expect(pastOf([session("old", "test", "2026-01-02T00:00:00Z"), session("left", "test", "2026-01-05T00:00:00Z"), session("open", "test"), session("smart", "smart", "2026-01-04T00:00:00Z"), session("new", "test", "2026-01-03T00:00:00Z")], "test").map((s) => s.id)).toEqual(["new", "old"]);
});
