import type { Attempt, Session } from "@slate/shared";
import { formatDay } from "../../app/format.ts";
import { Blocks } from "../../ui/index.tsx";
import { attemptsOf, outOf, percent, total } from "../../ui/question/marks.ts";

/** Tests that have been handed in, newest first. */
export const pastTests = (sessions: readonly Session[]) => sessions.filter((s) => s.mode === "test" && s.finishedAt).sort((a, b) => b.finishedAt!.localeCompare(a.finishedAt!));

export function Tests({ tests, attempts }: { tests: Session[]; attempts: Attempt[] }) {
  return <table className="progress-table progress-tests">
    <thead className="sr"><tr><th scope="col">Date</th><td /><th scope="col">Percentage</th><th scope="col">Marks</th></tr></thead>
    <tbody>{tests.map((test) => {
      const marks = total(attemptsOf(test, attempts)), share = percent(marks);
      return <tr key={test.id}><th scope="row">{formatDay(test.finishedAt!)}</th><td aria-hidden="true"><Blocks value={share} max={100} count={20} label="" /></td><td>{share}%</td><td>{outOf(marks)}</td></tr>;
    })}</tbody>
  </table>;
}
