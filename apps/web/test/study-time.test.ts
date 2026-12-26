import type { StudyTime } from "@slate/shared";
import { expect, it } from "vitest";
import { formatDuration } from "../src/app/format.ts";
import { drawHourglass } from "../src/art/hourglass.ts";
import { byDay, lastDays, total } from "../src/ui/study-time/days.ts";

/** On a day of December 2026, by the clock on the wall. */
const time = (day: number, hour: number, minutes: number): StudyTime => ({ id: `${day}-${hour}`, kind: "stopwatch", startedAt: new Date(2026, 11, day, hour).toISOString(), seconds: minutes * 60 });
const times = [time(10, 9, 50), time(20, 0, 5), time(25, 23, 30), time(26, 0, 10), time(26, 18, 20)];

it("adds up the last seven days, each from midnight to midnight where the student is", () => {
  const days = lastDays(times, new Date(2026, 11, 26, 19));
  expect(days.map((day) => [day.date.getDate(), day.seconds / 60])).toEqual([[20, 5], [21, 0], [22, 0], [23, 0], [24, 0], [25, 30], [26, 30]]);
  expect(total(days)).toBe(65 * 60);
});
it("lists the sessions by day, newest first", () => {
  expect(byDay(times).map((day) => [day.date.getDate(), day.times.map((t) => t.id)])).toEqual([[26, ["26-18", "26-0"]], [25, ["25-23"]], [20, ["20-0"]], [10, ["10-9"]]]);
});
it("says how long in a few letters", () => {
  expect([0, 45, 60, 1500, 3600, 3900].map(formatDuration)).toEqual(["0 min", "45 sec", "1 min", "25 min", "1 h", "1 h 5 min"]);
});
it("never loses a grain of sand", () => {
  const count = (share: number) => { const drawn = drawHourglass(share).join(""); return [drawn.split("a").length - 1, drawn.split("p").length - 1] as const; };
  const all = count(0)[0];
  for (const share of [0, 0.1, 0.37, 0.5, 0.99, 1]) { const [ahead, learned] = count(share); expect(ahead + learned).toBe(all); }
  expect(count(1)).toEqual([0, all]);
});
