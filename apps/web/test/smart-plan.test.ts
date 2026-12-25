import { describe, expect, it } from "vitest";
import type { Step } from "@slate/shared";
import { placeIn, roundName, stepName, toMap, wayOn, whyAsked } from "../src/features/smart/plan.ts";

const card = (cycle: number): Step => ({ kind: "card", cycle, cardId: "c" });
const question = (cycle: number, purpose: "new" | "recall" | "final" = "new"): Step => ({ kind: "question", cycle, questionId: "q", purpose });
const plan = { cycles: 2, steps: [card(1), card(1), question(1), card(2), question(2), question(2, "recall"), question(3, "final"), question(3, "final")] };
const states = (done: number, now: number) => toMap(plan, done, now).map((c) => c.steps.map((s) => s.state[0]).join("")).join(" ");

describe("the session map", () => {
  it("groups steps by cycle and names the last round", () => {
    expect(toMap(plan, 0, 0).map((c) => [c.name, c.steps.map((s) => s.kind[0]).join("")])).toEqual([["1", "ccq"], ["2", "cqq"], ["Final", "qq"]]);
  });
  it("shows what is done, where the student is, and what is ahead", () => {
    expect(states(0, 0)).toBe("naa aaa aa");
    expect(states(4, 4)).toBe("ddd dna aa");
    expect(states(8, 8)).toBe("ddd ddd dd");
  });
  it("counts a question as done while its mark is on screen", () => expect(states(3, 2)).toBe("ddd aaa aa"));
  it("works without a final round, as in a topic with one question", () => {
    expect(toMap({ cycles: 1, steps: [question(1)] }, 0, 0)).toEqual([{ name: "1", steps: [{ kind: "question", state: "now" }] }]);
  });
});

it("says where the student is in words", () => {
  expect([0, 5, 6, 8].map((at) => `${roundName(plan, at)}, ${stepName(plan, at)}`)).toEqual(["Cycle 1 of 2, step 1 of 8", "Cycle 2 of 2, step 6 of 8", "Final round, step 7 of 8", "All done, 8 of 8 steps"]);
});
it("says how many cards come before the questions", () => {
  expect(plan.steps.map((_, at) => placeIn(plan, at))).toEqual([
    "Flashcard 1 of 2, then 1 question", "Flashcard 2 of 2, then 1 question", "Question 1 of 1",
    "Flashcard 1 of 1, then 2 questions", "Question 1 of 2", "Question 2 of 2", "Question 1 of 2", "Question 2 of 2",
  ]);
});
it("names what comes next", () => {
  expect(plan.steps.map((_, at) => wayOn(plan, at))).toEqual(["Next card", "On to the questions", "Start cycle 2", "On to the questions", "Next question", "Start the final round", "Next question", "See your marks"]);
});
it("explains only the questions that aren't new", () => {
  expect(whyAsked(question(1))).toBeUndefined();
  expect(whyAsked(question(2, "recall"))).toMatch(/earlier/);
  expect(whyAsked(question(3, "final"))).toMatch(/session/);
});
