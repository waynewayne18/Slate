import type { Attempt, Mode, Outline, Progress, Question, Session } from "@slate/shared";
import { masteryByConcept, masteryOf } from "./mastery.ts";

/** A concept is reviewed once one of its questions has been answered in a smart session, marked or not. */
export function reviewedConcepts(sessions: readonly Session[], questions: readonly Pick<Question, "id" | "conceptId">[]): Set<string> {
  const answered = new Set(sessions.filter((s) => s.mode === "smart").flatMap((s) => Object.keys(s.answers)));
  return new Set(questions.filter((q) => answered.has(q.id)).map((q) => q.conceptId));
}

export function summarise(outline: Outline, sessions: readonly Session[], attempts: readonly Attempt[], questions: readonly Question[]): Progress {
  const reviewed = reviewedConcepts(sessions, questions);
  const mastery = masteryByConcept(attempts);
  const total = (list: readonly Attempt[]) => ({ answered: list.length, awarded: sum(list, (a) => a.awarded), max: sum(list, (a) => a.max) });
  const mode = (m: Mode) => total(attempts.filter((a) => a.mode === m));
  const concepts = outline.categories.flatMap((c) => c.concepts);
  return {
    ...total(attempts),
    fullMarks: attempts.filter((a) => a.awarded === a.max).length,
    coverage: { covered: concepts.filter((c) => reviewed.has(c.id)).length, total: concepts.length },
    byMode: { smart: mode("smart"), quickfire: mode("quickfire"), test: mode("test") },
    categories: outline.categories.map((c) => ({
      id: c.id, name: c.name,
      concepts: c.concepts.map((x) => {
        const answered = attempts.filter((a) => a.conceptId === x.id).length;
        return { id: x.id, name: x.name, reviewed: reviewed.has(x.id), answered, mastery: answered ? masteryOf(mastery, x.id) : 0 };
      }),
    })),
  };
}

const sum = <T>(items: readonly T[], value: (item: T) => number) => items.reduce((n, item) => n + value(item), 0);
