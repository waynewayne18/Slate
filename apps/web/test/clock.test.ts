import { describe, expect, it } from "vitest";
import { AWAY_MS, begin, carryOn, digits, fallen, halt, look, studied, toStudyTime, type Clock } from "../src/app/clock/clock.ts";

const MINUTE = 60_000, START = Date.UTC(2026, 11, 26, 10), topic = { id: "networks", name: "Networks" };
const timer = (minutes = 30) => begin("timer", topic, START, minutes * MINUTE), stopwatch = () => begin("stopwatch", topic, START);
/** Looks every second from the last look on, as the screen does. The student does something in each second for which `there` says so. */
function run(clock: Clock, ms: number, there: (at: number) => boolean = () => true, stopWhenAway = true): Clock {
  let active = clock.active;
  for (let at = clock.seen + 1000, end = clock.seen + ms; at <= end; at += 1000) { if (there(at)) active = at; clock = look(clock, at, active, stopWhenAway); }
  return clock;
}
const nobody = () => false;

describe("a timer", () => {
  it("ends on time, with its whole length studied", () => {
    const clock = look(run(timer(), 29 * MINUTE), START + 31 * MINUTE, START, true);
    expect(clock.stop).toBe("time-up");
    expect(toStudyTime(clock)).toEqual({ id: clock.id, kind: "timer", startedAt: "2026-12-26T10:00:00.000Z", seconds: 1800, length: 1800 });
  });
  it("doesn't count its pauses", () => {
    const paused = halt(run(timer(), 10 * MINUTE), "hand", START + 10 * MINUTE);
    expect(look(paused, START + 60 * MINUTE, 0, true)).toBe(paused);
    const again = run(carryOn(paused, START + 60 * MINUTE), 5 * MINUTE);
    expect([again.stop, studied(again)]).toEqual([undefined, 15 * MINUTE]);
    expect(run(again, 15 * MINUTE).stop).toBe("time-up");
  });
  it("runs on when nothing is touched, because the student may be reading on paper", () => {
    expect(run(timer(), 20 * MINUTE, nobody).stop).toBeUndefined();
  });
  it("waits while Snow Study is closed or the computer sleeps", () => {
    const clock = look(run(timer(), 10 * MINUTE), START + 8 * 60 * MINUTE, 0, true);
    expect([clock.stop, studied(clock)]).toEqual(["closed", 10 * MINUTE]);
  });
  it("keeps what was studied when it is ended early, and nothing from a slip of the finger", () => {
    expect(toStudyTime(halt(run(timer(), 90_000), "finished", START + 90_500))).toMatchObject({ seconds: 90, length: 1800 });
    expect(toStudyTime(halt(timer(), "finished", START + 400))).toBeUndefined();
  });
});

describe("the stopwatch", () => {
  it("pauses once the student has been away for five minutes, and doesn't count them", () => {
    const left = START + 20 * MINUTE, there = (at: number) => at <= left;
    expect(run(stopwatch(), 20 * MINUTE + AWAY_MS, there).stop).toBeUndefined();
    const clock = run(stopwatch(), 21 * MINUTE + AWAY_MS, there);
    expect([clock.stop, studied(clock)]).toEqual(["away", 20 * MINUTE]);
    expect(studied(run(carryOn(clock, START + 90 * MINUTE), MINUTE))).toBe(21 * MINUTE);
  });
  it("keeps going if the student chose that", () => {
    const clock = run(stopwatch(), 60 * MINUTE, nobody, false);
    expect([clock.stop, studied(clock)]).toEqual([undefined, 60 * MINUTE]);
  });
});

it("shows the time left on a timer and the time gone on a stopwatch", () => {
  expect([0, 1, 1000, 30 * MINUTE].map((ms) => digits({ length: 30 * MINUTE }, ms))).toEqual(["30:00", "30:00", "29:59", "0:00"]);
  expect([999, 61_000, 3_665_000].map((ms) => digits({}, ms))).toEqual(["0:00", "1:01", "1:01:05"]);
  expect([0, 15 * MINUTE, 30 * MINUTE].map((ms) => fallen({ length: 30 * MINUTE }, ms))).toEqual([0, 0.5, 1]);
  expect(fallen({}, 90_000)).toBe(0.5);
});
