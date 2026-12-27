import { seeded } from "@slate/engine";
import { describe, expect, it } from "vitest";
import { dinosaur } from "../src/features/games/dinosaur.ts";
import type { Game, Input, Key, Pen } from "../src/features/games/game.ts";
import { pong } from "../src/features/games/pong.ts";
import { snake } from "../src/features/games/snake.ts";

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

  it("goes to 7, and Slate wins against nobody", () => {
    const { state } = play(pong, () => nothing, 120);
    expect(pong.end(state)).toMatch(/^Slate won 7 to \d\.$/);
  });
  it("can be won by someone who aims, so Slate isn't unbeatable", () => {
    const won = [1, 2, 3, 4, 5].filter((seed) => pong.end(play(pong, follow(-9), 600, seed).state).startsWith("You won"));
    expect(won).toHaveLength(5);
  });
  it("keeps the paddles in the picture", () => {
    const { state } = play(pong, () => press("down"), 2);
    const paddle = look(pong, state).find((s) => s.paint === "learned")!;
    expect(paddle.y + paddle.height).toBe(pong.height);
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
