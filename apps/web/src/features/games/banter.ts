import type { Random } from "@snow/engine";
import { BANTER, type Line } from "./banter-lines.ts";
import type { Tumble } from "./tumble.ts";

/** Both sides' points in a game against Perry, and how many win it. */
export interface Standing { you: number; perry: number; toWin: number }

/** This many points is a lot to be ahead by, and to win by. */
const FAR = 3, THRASHED = 5;

/** What there is to talk about when the points went from `before` to `now`. */
export function occasion(before: Standing, now: Standing): Exclude<keyof typeof BANTER, Tumble> {
  const { you, perry, toWin } = now, gap = perry - you, perryScored = perry > before.perry;
  if (perry >= toWin) return gap >= THRASHED ? "perryThrashesYou" : "perryWins";
  if (you >= toWin) return -gap >= THRASHED ? "studentThrashesPerry" : "studentWins";
  if (perryScored && perry === toWin - 1) return "perryNearlyWins";
  if (!perryScored && you === toWin - 1) return "studentNearlyWins";
  if (gap === 0) return "level";
  if (gap > 0) return perryScored ? (gap >= FAR ? "farAhead" : "ahead") : "shrug";
  return perryScored ? "comeback" : -gap >= FAR ? "farBehind" : "behind";
}

/** Follows a game and has something to say after each point. It goes through all it knows for a moment before it says the same thing twice. */
export class Banter {
  private readonly said = new Set<Line>();
  private last: Standing | undefined;
  constructor(private readonly random: Random) {}

  /** A new game. */
  start(standing: Standing): Line { this.last = standing; return this.pick(BANTER.start); }
  /** Something to say if a point was scored since the last time. */
  hear(standing: Standing): Line | undefined {
    const before = this.last;
    this.last = standing;
    return before && (before.you !== standing.you || before.perry !== standing.perry) ? this.pick(BANTER[occasion(before, standing)]) : undefined;
  }
  /** After flipping round the screen. */
  land(tumble: Tumble): Line { return this.pick(BANTER[tumble]); }
  private pick(lines: readonly Line[]): Line {
    if (lines.every((one) => this.said.has(one))) for (const one of lines) this.said.delete(one);
    const fresh = lines.filter((one) => !this.said.has(one)), line = fresh[Math.floor(this.random() * fresh.length)]!;
    this.said.add(line);
    return line;
  }
}
