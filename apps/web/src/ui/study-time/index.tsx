import { useState } from "react";
import type { StudyTime } from "@slate/shared";
import { formatDuration } from "../../app/format.ts";
import { lastDays, total } from "./days.ts";
import "./study-time.css";

const weekday = new Intl.DateTimeFormat("en-GB", { weekday: "short" });

/** How long a topic has been studied: three totals, and a bar for each of the last seven days. */
export function StudyTimes({ times }: { times: StudyTime[] }) {
  const [now] = useState(() => new Date()), days = lastDays(times, now), most = Math.max(...days.map((day) => day.seconds)), today = days.at(-1)!;
  const totals = [["Today", today.seconds], ["Last 7 days", total(days)], ["In all", total(times)]] as const;
  return <div className="study-time">
    <dl>{totals.map(([name, seconds]) => <div key={name}><dt>{name}</dt><dd>{formatDuration(seconds)}</dd></div>)}</dl>
    <ol aria-label="The last 7 days">{days.map((day) => <li key={day.date.getTime()}>
      <span className="study-time-value">{day.seconds > 0 && formatDuration(day.seconds)}</span>
      <i style={{ height: `${most ? (day.seconds / most) * 100 : 0}%` }} />
      <span className="soft small">{day === today ? "Today" : weekday.format(day.date)}</span>
    </li>)}</ol>
  </div>;
}
