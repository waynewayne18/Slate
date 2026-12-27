import type { Standing } from "./banter.ts";

/** Who won how many games, on this computer. */
export interface Wins { you: number; perry: number }
/** Perry loses it and flips round the screen: "flips" when the student is 3, 6, 9 and so on games ahead, "flawless" for a win without losing a point. */
export type Tumble = "flips" | "flawless";

const EVERY = 3;

/** What a game that has just ended does to Perry. `wins` counts that game too. */
export function tumbleAfter({ you, perry }: Standing, wins: Wins): Tumble | undefined {
  if (you <= perry) return undefined;
  if (perry === 0) return "flawless";
  const lead = wins.you - wins.perry;
  return lead > 0 && lead % EVERY === 0 ? "flips" : undefined;
}

export interface Room { width: number; height: number }
/** Where the middle of Perry is, how far round Perry has turned, in degrees, and how large Perry is. */
export interface Moment { x: number; y: number; turned: number; scale: number }

/** How long it takes, how often Perry goes round the screen, the small loops on the way, the flips, and how large Perry gets. */
export const SHOWS: Record<Tumble, { ms: number; rounds: number; loops: number; flips: number; scale: number }> = {
  flips: { ms: 2600, rounds: 1, loops: 4, flips: 6, scale: 1.2 },
  flawless: { ms: 6500, rounds: 2, loops: 9, flips: 16, scale: 1.9 },
};

/** Perry's way round a screen: circles on a big circle, from `home` and back to it. `size` is Perry's own, and nothing of Perry leaves the screen. */
export function flight(tumble: Tumble, room: Room, home: { x: number; y: number }, size: number, moments = 120): Moment[] {
  const { rounds, loops, flips, scale } = SHOWS[tumble], middle = { x: room.width / 2, y: room.height / 2 };
  // From one corner of Perry to the other, because Perry is turning.
  const edge = (size * scale * Math.SQRT2) / 2, across = Math.max(0, middle.x - edge), down = Math.max(0, middle.y - edge), small = Math.min(across, down) * 0.35;
  const from = Math.atan2(home.y - middle.y, home.x - middle.x);
  return Array.from({ length: moments + 1 }, (_, i) => {
    const time = i / moments, away = Math.min(1, smooth(time / 0.15), smooth((1 - time) / 0.15));
    const big = from + time * rounds * 2 * Math.PI, little = time * loops * 2 * Math.PI;
    const x = middle.x + (across - small) * Math.cos(big) + small * Math.cos(little), y = middle.y + (down - small) * Math.sin(big) + small * Math.sin(little);
    return { x: home.x + (x - home.x) * away, y: home.y + (y - home.y) * away, turned: time * flips * 360, scale: 1 + (scale - 1) * away };
  });
}
/** From 0 to 1 without a jolt at either end. */
const smooth = (share: number) => { const t = Math.min(1, Math.max(0, share)); return t * t * (3 - 2 * t); };
