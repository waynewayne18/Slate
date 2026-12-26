import type { StudyTime } from "@slate/shared";

export interface Day { date: Date; seconds: number }
const midnight = (at: Date, back = 0) => new Date(at.getFullYear(), at.getMonth(), at.getDate() - back);
export const total = (times: readonly { seconds: number }[]) => times.reduce((sum, time) => sum + time.seconds, 0);

/** The study time of each of the last `count` days, today last. A session belongs to the day it began. */
export function lastDays(times: readonly StudyTime[], today: Date, count = 7): Day[] {
  return Array.from({ length: count }, (_, i) => {
    const date = midnight(today, count - 1 - i);
    return { date, seconds: total(times.filter((time) => midnight(new Date(time.startedAt)).getTime() === date.getTime())) };
  });
}

/** The same sessions by the day they began, newest first. */
export function byDay(times: readonly StudyTime[]): { date: Date; times: StudyTime[] }[] {
  const newest = [...times].sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  return [...Map.groupBy(newest, (time) => midnight(new Date(time.startedAt)).getTime())].map(([date, inside]) => ({ date: new Date(date), times: inside }));
}
