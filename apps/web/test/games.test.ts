import { seeded } from "@snow/engine";
import { describe, expect, it } from "vitest";
import { allowance } from "../src/features/games/allowance.ts";
import { dinosaur } from "../src/features/games/dinosaur.ts";
import { Banter, occasion } from "../src/features/games/banter.ts";
import { BANTER } from "../src/features/games/banter-lines.ts";
import type { Game, Input, Key, Pen } from "../src/features/games/game.ts";
import { pong } from "../src/features/games/pong.ts";
import { snake } from "../src/features/games/snake.ts";
import { flight, tumbleAfter } from "../src/features/games/tumble.ts";

const FRAME = 1 / 60;
interface Seen { paint: string; x: number; y: number; width: number; height: number }
/** What is on the picture. The players in these tests look at that, as a student does, and not at the state. */
function look(game: Game, state: unknown): Seen[] {
  const seen: Seen[] = [], pen: Pen = {
    box: (paint, x, y, width, height) => { seen.push({ paint, x, y, width, height }); },
    sprite: (paint, rows, x, y) => { seen.push({ paint, x, y, width: rows[0]!.length, height: rows.length }); },
  };
  game.draw(pen, state);
  return seen;
}
const nothing: Input = { held: new Set(), pressed: [] };
const press = (...keys: Key[]): Input => ({ held: new Set(keys), pressed: keys });

/** Plays until the end, or for so many seconds. */
function play(game: Game, player: (seen: Seen[]) => Input, seconds: number, seed = 1) {
  const random = seeded(seed), state = game.start(random);
  let time = 0;
  for (; time < seconds && !game.over(state); time += FRAME) game.step(state, FRAME, player(look(game, state)), random);
  return { state, time, over: game.over(state), result: game.record.of(state) };
}

describe("every minigame", () => {
  it.each([pong, snake, dinosaur])("$name ends when nobody plays, says how it went and has a picture for the hub", (game) => {
    const { state, over } = play(game, () => nothing, 120);
    expect(over).toBe(true);
    expect(game.end(state)).toMatch(/\.$/);
    expect(new Set(look(game, game.sample(seeded(1))).map((s) => s.paint))).toEqual(expect.objectContaining(new Set(["learned", "ahead"])));
  });
});

describe("Pong", () => {
  /** Holds the paddle where the ball is, a little off the middle so that the ball goes back steeply. */
  const follow = (off: number) => (seen: Seen[]): Input => ({ ...nothing, point: (seen.find((s) => s.paint === "ink")!.y + off) / pong.height });

  it("goes to 7, and Perry wins against nobody", () => {
    const { state } = play(pong, () => nothing, 120);
    expect(pong.end(state)).toMatch(/^Perry won 7 to \d\.$/);
  });
  it("can be won by someone who aims, so Perry isn't unbeatable", () => {
    const won = [1, 2, 3, 4, 5].filter((seed) => pong.end(play(pong, follow(-9), 600, seed).state).startsWith("You won"));
    expect(won).toHaveLength(5);
  });
  it("keeps the paddles in the picture", () => {
    const { state } = play(pong, () => press("down"), 2);
    const paddle = look(pong, state).find((s) => s.paint === "learned")!;
    expect(paddle.y + paddle.height).toBe(pong.height);
  });
});

describe("Perry as the opponent", () => {
  const points = (you: number, perry: number) => ({ you, perry, toWin: 7 });
  it.each([
    [[0, 0], [0, 1], "ahead"], [[1, 3], [1, 4], "farAhead"], [[0, 3], [1, 3], "shrug"], [[2, 3], [3, 3], "level"], [[2, 2], [3, 2], "behind"], [[3, 1], [4, 1], "farBehind"], [[4, 1], [4, 2], "comeback"],
    [[2, 5], [2, 6], "perryNearlyWins"], [[5, 2], [6, 2], "studentNearlyWins"], [[5, 6], [5, 7], "perryWins"], [[1, 6], [1, 7], "perryThrashesYou"], [[6, 6], [7, 6], "studentWins"], [[6, 1], [7, 1], "studentThrashesPerry"],
  ] as const)("knows what %j to %j means", ([a, b], [c, d], expected) => { expect(occasion(points(a, b), points(c, d))).toBe(expected); });
  it("speaks once for each point, and says nothing twice until it has said it all", () => {
    const banter = new Banter(seeded(3)), heard: string[] = [];
    banter.start(points(0, 0));
    expect(banter.hear(points(0, 0))).toBeUndefined();
    for (let i = 0; i < BANTER.behind.length; i++) { banter.start(points(2, 2)); heard.push(banter.hear(points(3, 2))!.says); expect(banter.hear(points(3, 2))).toBeUndefined(); }
    expect(new Set(heard).size).toBe(BANTER.behind.length);
  });
  it("has several tempers for losing", () => {
    expect(new Set([...BANTER.studentWins, ...BANTER.studentThrashesPerry].map(({ mood }) => mood)).size).toBeGreaterThanOrEqual(6);
  });
});

describe("Perry flipping round the screen", () => {
  const after = (you: number, perry: number, wins: readonly [number, number]) => tumbleAfter({ you, perry, toWin: 7 }, { you: wins[0], perry: wins[1] });
  it("happens when you are 3, 6 or 9 games ahead", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter((games) => after(7, 4, [games, 0]))).toEqual([3, 6, 9]);
    expect(after(7, 4, [12, 9])).toBe("flips");
  });
  it("never happens when Perry has just won, or is ahead or level in games", () => {
    expect([after(4, 7, [4, 1]), after(7, 4, [2, 5]), after(7, 4, [3, 3])]).toEqual([undefined, undefined, undefined]);
  });
  it("is the big one after a win without losing a point, whoever is ahead in games", () => { expect([after(7, 0, [1, 0]), after(7, 0, [3, 0]), after(7, 0, [1, 8])]).toEqual(["flawless", "flawless", "flawless"]); });
  it.each([[1280, 800], [390, 844], [320, 480]])("stays on a screen of %i by %i, and starts and ends at Perry's place", (width, height) => {
    const home = { x: width - 70, y: 70 };
    for (const tumble of ["flips", "flawless"] as const) {
      const way = flight(tumble, { width, height }, home, 96);
      for (const { x, y } of [way[0]!, way.at(-1)!]) { expect(x).toBeCloseTo(home.x); expect(y).toBeCloseTo(home.y); }
      expect(way.at(-1)!.turned % 360).toBe(0);
      const xs = way.map(({ x }) => x), ys = way.map(({ y }) => y);
      expect(Math.min(...xs, ...ys)).toBeGreaterThan(40);
      expect(Math.max(...xs)).toBeLessThan(width - 40); expect(Math.max(...ys)).toBeLessThan(height - 40);
      // It crosses most of the screen, both ways.
      expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(height * 0.4);
    }
  });
});

describe("Snake", () => {
  const head = (seen: Seen[]) => seen.find((s) => s.paint === "learned")!, food = (seen: Seen[]) => seen.find((s) => s.paint === "ahead");
  const square = ({ x, y }: { x: number; y: number }) => ({ x: Math.floor(x / 10), y: Math.floor(y / 10) });

  it("grows by one for each piece it eats", () => {
    const { state, result } = play(snake, (seen) => {
      const at = square(head(seen)), to = square(food(seen)!);
      return press(at.y !== to.y ? (to.y > at.y ? "down" : "up") : to.x > at.x ? "right" : "left");
    }, 40);
    expect(result).toBeGreaterThan(1);
    expect(look(snake, state).filter((s) => s.paint === "learned")).toHaveLength(4 + result);
  });
  it("can't turn back into itself, and makes both of two quick turns", () => {
    const random = seeded(1), state = snake.start(random), start = square(head(look(snake, state)));
    snake.step(state, FRAME, press("left"), random);
    snake.step(state, 0.2, nothing, random);
    expect(square(head(look(snake, state)))).toEqual({ x: start.x + 1, y: start.y });
    snake.step(state, FRAME, press("up", "left"), random);
    snake.step(state, 0.2, nothing, random); snake.step(state, 0.2, nothing, random);
    expect(square(head(look(snake, state)))).toEqual({ x: start.x, y: start.y - 1 });
    expect(snake.over(state)).toBe(false);
  });
});

describe("Dinosaur run", () => {
  /** Jumps when something low comes near, and ducks under what is high. */
  function runner(): (seen: Seen[]) => Input {
    let before: Seen[] = [];
    return (seen) => {
      const next = seen.filter((s) => s.paint === "ahead" && s.x + s.width > 24).sort((a, b) => a.x - b.x)[0];
      const last = next && before.find((s) => s.paint === "ahead" && s.height === next.height && s.y === next.y && s.x > next.x && s.x - next.x < 10);
      const speed = next && last ? (last.x - next.x) / FRAME : 105;
      before = seen;
      if (!next) return nothing;
      const high = next.y + next.height < 82;
      if (high) return next.x < 24 + 16 + speed * 0.1 ? press("down") : nothing;
      return next.x - 38 < speed * 0.17 ? press("up") : nothing;
    };
  }
  it("can be survived for minutes, also at full speed and with birds", () => {
    const results = [1, 2, 3, 4, 5, 6].map((seed) => play(dinosaur, runner(), 180, seed));
    expect(results.map(({ over }) => over)).toEqual(results.map(() => false));
  });
  it("jumps higher the longer the key is held", () => {
    const top = (frames: number) => {
      const random = seeded(1), state = dinosaur.start(random);
      let highest = 200;
      for (let i = 0; i < 50; i++) { dinosaur.step(state, FRAME, i < frames ? press("go") : nothing, random); highest = Math.min(highest, look(dinosaur, state).find((s) => s.paint === "learned")!.y); }
      return highest;
    };
    expect(top(30)).toBeLessThan(top(3) - 8);
  });
});

describe("the time for minigames", () => {
  const MINUTE = 60;
  it("is ten minutes a day, and five more for every half hour of studying", () => {
    expect([0, 29, 30, 59, 60, 150].map((studied) => allowance(studied * MINUTE, 0).left / MINUTE)).toEqual([10, 10, 15, 15, 20, 35]);
    expect(allowance(30 * MINUTE, 12 * MINUTE)).toEqual({ left: 3 * MINUTE, study: 0 });
  });
  it("says how much studying it takes to play again, and then that is enough", () => {
    for (const studied of [0, 10, 30, 75]) for (const played of [10, 12, 15, 22, 40]) {
      const { left, study } = allowance(studied * MINUTE, played * MINUTE);
      if (left) { expect(study).toBe(0); continue; }
      expect(allowance(studied * MINUTE + study, played * MINUTE).left).toBeGreaterThan(0);
      expect(allowance(studied * MINUTE + study - 1, played * MINUTE).left).toBe(0);
    }
    expect(allowance(10 * MINUTE, 10 * MINUTE).study).toBe(20 * MINUTE);
  });
  it("takes a game that ran over off the next minutes", () => {
    expect(allowance(30 * MINUTE, 13 * MINUTE).left).toBe(2 * MINUTE);
    expect(allowance(0, 16 * MINUTE).study).toBe(60 * MINUTE);
  });
});
