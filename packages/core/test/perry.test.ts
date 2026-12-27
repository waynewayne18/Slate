import { beforeEach, describe, expect, it } from "vitest";
import { createSnow, MemoryFiles } from "@snow/core";
import type { Api, Mood } from "@snow/shared";
import { LINES } from "../src/perry/lines.ts";
import { moodAt } from "../src/perry/mood.ts";
import { FakeAi, noCredits } from "./fake-ai.ts";

const HOUR = 3_600_000, DAY = 24 * HOUR, NOW = Date.UTC(2026, 11, 27, 12);
const mood = (...daysAgo: number[]) => moodAt(NOW, daysAgo.map((days) => NOW - days * DAY), false).mood;

describe("Perry's mood", () => {
  it("is sad once nothing was studied for three days, and says how many it was", () => {
    expect([mood(2.9), mood(3), mood(40, 8)]).toEqual([expect.not.stringMatching("sad"), "sad", "sad"]);
    expect(moodAt(NOW, [NOW - 8.5 * DAY], false).says).toContain("8 days");
    // Nothing to miss yet.
    expect(mood()).not.toBe("sad");
  });
  it("is glad for a while when the student comes back, and then gets over it", () => {
    expect([mood(9, 0), mood(9, 0.05, 0.01)]).toEqual(["glad", "glad"]);
    expect(["glad", "sad"]).not.toContain(mood(9, 0.2));
    expect(mood(2, 1, 0)).not.toBe("glad");
  });
  it("is cross with somebody who tries to break Snow Study, whatever else there is", () => {
    expect(moodAt(NOW, [NOW - 9 * DAY], true).mood).toBe("cross");
  });
  it("comes and goes by itself, a bit less than half of the time, and stays the same for an hour or two", () => {
    const times = Array.from({ length: 1200 }, (_, i) => NOW + i * 2 * HOUR), moods = times.map((now) => moodAt(now, [now - HOUR], false).mood);
    const count = (one: Mood) => moods.filter((m) => m === one).length;
    expect(count("calm") / moods.length).toBeGreaterThan(0.5);
    expect(count("calm") / moods.length).toBeLessThan(0.6);
    for (const one of ["happy", "excited", "sleepy", "grumpy", "silly", "cool"] as const) expect(count(one)).toBeGreaterThan(50);
    for (const now of times.slice(0, 50)) expect(moodAt(now + HOUR, [now], false)).toEqual(moodAt(now, [now], false));
  });
  it("leaves no gap in what Perry says", () => {
    for (const { says } of Object.values(LINES)) for (const line of says) expect(line.replace("{days}", "4")).not.toMatch(/[{}]/);
  });
});

describe("Perry in the app", () => {
  let ai: FakeAi, snow: Api, now: number, topic: string;
  beforeEach(async () => {
    ai = new FakeAi(); now = NOW;
    snow = createSnow({
      files: new MemoryFiles(), now: () => now, connections: { list: async () => [{ id: "a", name: "a", about: "", setup: "installed", ready: true, detail: "", models: [] }], connect: async () => ({}), disconnect: async () => {}, ...noCredits, open: async () => ai },
      readUpload: async () => ({ text: "", type: "text/plain" }), makePdf: async () => new Uint8Array(), findImage: async () => undefined, findRelease: async () => undefined, version: "0.9.0",
    });
    topic = (await snow.createTopic("Networks")).id;
  });
  it("cheers up when a question is asked, and lets the AI know how it felt", async () => {
    now += 5 * DAY;
    expect(await snow.perry()).toMatchObject({ mood: "sad", says: expect.stringContaining("5 days") });
    await snow.ask(topic, "Why?");
    expect(ai.calls.at(-1)!.system).toContain("You feel sad");
    expect((await snow.perry()).mood).toBe("glad");
  });
  it("counts reading as studying", async () => {
    now += 5 * DAY;
    await snow.noteReading();
    expect((await snow.perry()).mood).toBe("glad");
    // The same sitting, not a new one.
    now += HOUR / 2; await snow.noteReading();
    expect((await snow.perry()).mood).toBe("glad");
  });
  it("counts time with the timer from its end", async () => {
    now += 5 * DAY;
    await snow.saveStudyTime(topic, { id: "a", kind: "timer", startedAt: new Date(now - HOUR).toISOString(), seconds: 3600 });
    expect((await snow.perry()).mood).toBe("glad");
  });
});
