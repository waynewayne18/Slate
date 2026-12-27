import type { Attempt, Session } from "@slate/shared";
import { Button } from "../index.tsx";
import { attemptsOf, outOf, percent, total } from "./marks.ts";

const date = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeStyle: "short" });
export const when = (at: string) => date.format(new Date(at));

/** What `pastOf` found. */
export function PastSessions({ sessions, attempts, onOpen }: { sessions: readonly Session[]; attempts: readonly Attempt[]; onOpen: (session: Session) => void }) {
  return <ul className="past">{sessions.map((session) => {
    const marks = total(attemptsOf(session, attempts)), day = when(session.finishedAt!);
    return <li key={session.id}><span>{day}</span><span><strong className="pixel">{percent(marks)}%</strong> <span className="soft">{outOf(marks)}</span></span><Button aria-label={`See the marks from ${day}`} title="" onClick={() => onOpen(session)}>See the marks</Button></li>;
  })}</ul>;
}
