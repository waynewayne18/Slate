import { useState } from "react";
import type { StudyTime } from "@slate/shared";
import { useApi } from "../../app/api-context.tsx";
import { formatDay, formatDuration } from "../../app/format.ts";
import { useAction } from "../../app/use-load.ts";
import { Button, Dialog, Icon, Notice } from "../../ui/index.tsx";
import { byDay } from "../../ui/study-time/days.ts";
import { StudyTimes } from "../../ui/study-time/index.tsx";

const FIRST = 10;
const clockTime = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });

/** Every session with the timer or the stopwatch, under the totals. */
export function History({ topic, times, reload }: { topic: string; times: StudyTime[]; reload: () => void }) {
  const api = useApi();
  const [all, setAll] = useState(false), [asked, setAsked] = useState<StudyTime>();
  const remove = useAction(async (id: string) => { await api.removeStudyTime(topic, id); reload(); });
  // The list ends with a whole day, so no day shows only some of its sessions.
  const days = byDay(times), shown = all ? days : days.filter((_, i) => days.slice(0, i).reduce((n, day) => n + day.times.length, 0) < FIRST);
  return <section className="stack">
    <h2>History</h2>
    {!times.length ? <p className="soft">The time you study with the timer or the stopwatch is kept here.</p> : <>
      <StudyTimes times={times} />
      {remove.error && <Notice role="alert">{remove.error}</Notice>}
      {shown.map((day) => <div key={day.date.getTime()} className="timer-day">
        <h3>{formatDay(day.date.toISOString())}</h3>
        <ul>{day.times.map((time) => <li key={time.id}>
          <Icon name={time.kind === "timer" ? "timer" : "clock"} />
          <span>{clockTime.format(new Date(time.startedAt))} <span className="soft">{describe(time)}</span></span>
          <strong>{formatDuration(time.seconds)}</strong>
          <Button look="quiet" icon="remove" aria-label={`Delete ${formatDuration(time.seconds)} from ${clockTime.format(new Date(time.startedAt))}`} onClick={() => setAsked(time)} />
        </li>)}</ul>
      </div>)}
      {shown.length < days.length && <div><Button onClick={() => setAll(true)}>Show all of it</Button></div>}
    </>}
    {asked && <Dialog title="Delete this from your history?" onClose={() => setAsked(undefined)}>{(close) => <>
      <p>{formatDuration(asked.seconds)} on {formatDay(asked.startedAt)} will no longer count.</p>
      <div className="row"><Button onClick={close}>Keep it</Button><Button look="primary" onClick={() => { close(); void remove.run(asked.id); }}>Delete it</Button></div>
    </>}</Dialog>}
  </section>;
}

const describe = ({ kind, seconds, length }: StudyTime) => (kind === "stopwatch" ? "Stopwatch" : length && seconds < length ? `Timer, ended before its ${formatDuration(length)}` : "Timer");
