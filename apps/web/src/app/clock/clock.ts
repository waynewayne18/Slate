import type { StudyTime } from "@snow/shared";

/** Nothing touched in Snow Study for this long counts as being away. */
export const AWAY_MS = 5 * 60_000;
/** A window that is hidden still gets a turn every minute. A longer silence means that Snow Study was closed or the computer slept. */
const GAP_MS = 3 * 60_000;

/** hand: the student paused it. away: nobody was there. closed: Snow Study wasn't open. time-up: the timer reached its end. finished: the student ended it. */
export type Stop = "hand" | "away" | "closed" | "time-up" | "finished";
/** A timer or stopwatch that has been started. All times are in milliseconds, as from `Date.now()`. */
export interface Clock {
  id: string; kind: StudyTime["kind"]; startedAt: number;
  /** The topic it was started in, which gets the time. */
  topic: { id: string; name: string };
  /** How long the timer runs. */
  length?: number;
  /** What it had counted when it last started running, and when that was. */
  counted: number; since: number;
  /** The last look at the time, and the last sign of the student. */
  seen: number; active: number;
  /** Why it isn't running. */
  stop?: Stop;
  /** Its time is in the topic's history. */
  saved?: boolean;
}

export const begin = (kind: Clock["kind"], topic: Clock["topic"], now: number, length?: number): Clock =>
  ({ id: crypto.randomUUID(), kind, topic: { id: topic.id, name: topic.name }, startedAt: now, counted: 0, since: now, seen: now, active: now, ...(length ? { length } : {}) });

/** How long has been studied. */
export const studied = (clock: Clock, now = clock.seen) => clock.counted + (clock.stop ? 0 : Math.max(0, now - clock.since));

export const halt = (clock: Clock, stop: Stop, at: number): Clock => ({ ...clock, counted: studied(clock, at), seen: at, stop });
export function carryOn(clock: Clock, now: number): Clock {
  const { stop: _, ...rest } = clock;
  return { ...rest, since: now, seen: now, active: now };
}

/** Moves a running clock on to `now`, or stops it where it should have stopped. `active` is the last sign of the student in this window. */
export function look(clock: Clock, now: number, active: number, stopWhenAway: boolean): Clock {
  if (clock.stop) return clock;
  if (now - clock.seen > GAP_MS) return halt(clock, "closed", clock.seen);
  const end = clock.length === undefined ? Infinity : clock.since + clock.length - clock.counted;
  if (now >= end) return halt(clock, "time-up", end);
  const last = Math.max(clock.active, active);
  if (clock.kind === "stopwatch" && stopWhenAway && now - last > AWAY_MS) return halt(clock, "away", last);
  return { ...clock, seen: now, active: last };
}

export const isOver = (clock: Clock) => clock.stop === "time-up" || clock.stop === "finished";

/** What goes in the topic's history. Less than a second is a slip of the finger. */
export function toStudyTime({ id, kind, startedAt, length, ...clock }: Clock): StudyTime | undefined {
  const seconds = Math.floor(clock.counted / 1000);
  return seconds ? { id, kind, startedAt: new Date(startedAt).toISOString(), seconds, ...(length ? { length: length / 1000 } : {}) } : undefined;
}

/** What the clock shows: the time left on a timer, or the time on a stopwatch. */
export function digits(clock: Pick<Clock, "length">, ms: number): string {
  const seconds = clock.length === undefined ? Math.floor(ms / 1000) : Math.ceil((clock.length - ms) / 1000);
  const [hours, minutes, rest] = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
  const two = (n: number) => String(n).padStart(2, "0");
  return `${hours ? `${hours}:${two(minutes)}` : minutes}:${two(rest)}`;
}

/** How much of the sand has fallen, from 0 to 1. A stopwatch has no end, so its glass holds a minute and turns over. */
export const fallen = ({ length = 60_000 }: Pick<Clock, "length">, ms: number) => (ms === length ? 1 : (ms % length) / length);
