import { describe, expect, it } from "vitest";
import type { Step } from "@slate/shared";
import { answeredIn, placeIn, roundName, stepName, stopsIn, toMap, wayOn, whyAsked } from "../src/features/smart/plan.ts";

const card = (cycle: number): Step => ({ kind: "card", cycle, cardId: "c" });
let made = 0;
const question = (cycle: number, purpose: "new" | "recall" | "final" = "new"): Step => ({ kind: "question", cycle, questionId: `q${++made}`, purpose });
const plan = { cycles: 2, steps: [card(1), card(1), question(1), card(2), question(2), question(2, "recall"), question(3, "final"), question(3, "final")] };
/** A session with these questions answered, at this step. */
const at = (position: number, ...answered: number[]) => ({ ...plan, position, answers: Object.fromEntries(answered.map((n) => [`q${n}`, ""])) });
const states = (session: ReturnType<typeof at>, now = session.position) => toMap(session, now).map((c) => c.steps.map((s) => s.state[0]).join("")).join(" ");

describe("the session map", () => {
  it("groups steps by cycle and names the last round", () => {
    expect(toMap(at(0), 0).map((c) => [c.name, c.steps.map((s) => s.kind[0]).join("")])).toEqual([["1", "ccq"], ["2", "cqq"], ["Final", "qq"]]);
  });
  it("shows what is done, where the student is, and what is ahead", () => {
    expect(states(at(0))).toBe("naa aaa aa");
    expect(states(at(4, 1))).toBe("ddd dna aa");
    expect(states(at(8, 1, 2, 3, 4, 5))).toBe("ddd ddd dd");
  });
  it("counts a question as done while its mark is on screen", () => expect(states(at(3, 1), 2)).toBe("ddd aaa aa"));
  it("leaves what was jumped over open", () => expect(states(at(6, 5))).toBe("aaa aaa nd"));
  it("works without a final round, as in a topic with one question", () => {
    expect(toMap({ cycles: 1, steps: [question(1)], position: 0, answers: {} }, 0)).toEqual([{ name: "1", steps: [{ kind: "question", state: "now" }] }]);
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
it("says so when it leads back to something that was skipped", () => {
  expect([wayOn(plan, 7, 2), wayOn(plan, 7, 0), wayOn(plan, 7, 8)]).toEqual(["Go back to a question you skipped", "Go back to what you skipped", "See your marks"]);
});
it("lists every question by number, and each cycle's cards once", () => {
  expect(stopsIn(plan).map(({ name, stops }) => `${name}: ${stops.map((s) => `${s.number ?? "cards"}@${s.at}`).join(" ")}`)).toEqual(["Cycle 1: cards@0 1@2", "Cycle 2: cards@3 2@4 3@5", "Final round: 4@6 5@7"]);
  expect(answeredIn(at(6, 5))).toEqual({ answered: 1, questions: 5 });
});
it("explains only the questions that aren't new", () => {
  expect(whyAsked(question(1))).toBeUndefined();
  expect(whyAsked(question(2, "recall"))).toMatch(/earlier/);
  expect(whyAsked(question(3, "final"))).toMatch(/session/);
});
