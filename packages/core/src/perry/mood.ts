import { seeded } from "@slate/engine";
import type { Mood, Perry } from "@slate/shared";
import { z } from "zod";
import type { Files } from "../ports.ts";
import { JsonFiles } from "../storage/json-files.ts";
import type { TopicStore } from "../storage/topic-store.ts";
import { LINES } from "./lines.ts";
import type { Temper } from "./temper.ts";

const HOUR = 3_600_000, DAY = 24 * HOUR;
/** Without studying for this long, Perry is sad. */
const A_WHILE = 3 * DAY;
/** After that, Perry stays glad for this long once the student is back. */
const GLAD_FOR = 2 * HOUR;
/** A mood that has no reason lasts this long, and comes about this often. */
const PASSING = 2 * HOUR, HOW_OFTEN = 0.45;
const PASSING_MOODS = ["happy", "excited", "sleepy", "grumpy", "silly", "cool"] as const;

/** When the student read notes or cards, which leaves no other trace. */
const PATH = "perry.json", Read = z.object({ readAt: z.array(z.number()) });
const KEPT = 5;

/** How Perry feels and what Perry says about it. There is a reason first: a trick, a long time away, or the end of one. Otherwise a mood just comes along now and then. */
export function moodAt(now: number, studied: readonly number[], cross: boolean): Perry {
  const times = studied.filter((time) => time <= now).sort((a, b) => b - a), last = times[0];
  if (cross) return speak("cross", now);
  if (last !== undefined && now - last >= A_WHILE) return speak("sad", now, Math.floor((now - last) / DAY));
  const back = times.findIndex((time, i) => time - (times[i + 1] ?? time) >= A_WHILE);
  if (back >= 0 && now - times[back]! < GLAD_FOR) return speak("glad", now);
  const random = seeded(Math.floor(now / PASSING));
  return random() < HOW_OFTEN ? speak(PASSING_MOODS[Math.floor(random() * PASSING_MOODS.length)]!, now) : { mood: "calm" };
}
/** The same words for as long as the mood lasts, so they don't change while they are being read. */
function speak(mood: Exclude<Mood, "calm">, now: number, days = 0): Perry {
  const { says } = LINES[mood], pick = Math.floor(seeded(Math.floor(now / DAY) + 1)() * says.length);
  return { mood, says: says[pick]!.replace("{days}", String(days)) };
}

export class Moods {
  private readonly json: JsonFiles;
  constructor(files: Files, private readonly store: TopicStore, private readonly temper: Temper, private readonly now: () => number) { this.json = new JsonFiles(files); }

  async get(): Promise<Perry> { return moodAt(this.now(), await this.studied(), this.temper.isUp); }

  async noteReading(): Promise<void> {
    const now = this.now();
    // What was read in the same sitting is one time.
    await this.json.change(Read, PATH, (old = { readAt: [] }) => ({ readAt: [...old.readAt.filter((time, i, all) => i < all.length - 1 || now - time > HOUR), now].slice(-KEPT) }));
  }

  /** Every time the student did something in any topic. Making a topic counts, so a new one isn't sad on its first day. */
  private async studied(): Promise<number[]> {
    const read = (await this.json.get(Read, PATH))?.readAt ?? [];
    const topics = await Promise.all((await this.store.topics()).map(async ({ id, createdAt }) => {
      const [attempts, sessions, times, chat] = await Promise.all([this.store.attempts(id), this.store.sessions(id), this.store.studyTimes(id), this.store.chat(id)]);
      return [createdAt, ...attempts.map((a) => a.at), ...sessions.map((s) => s.startedAt), ...chat.map((m) => m.at)].map(Date.parse).concat(times.map((t) => Date.parse(t.startedAt) + t.seconds * 1000));
    }));
    return [...read, ...topics.flat()];
  }
}

/** For the AI that speaks as Perry. A mood is for show, and the explaining stays as good as ever. */
export const inMood = ({ mood }: Perry) => (mood === "calm" ? "" : `\nYou feel ${LINES[mood].feels}. Let it show in a few words at most, and not in every reply. It never makes an explanation shorter, less exact or less kind, and you never make the student feel guilty.`);
