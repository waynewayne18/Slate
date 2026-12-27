import type { Random } from "@slate/engine";
import { game, type Key } from "./game.ts";

const CELL = 10, COLUMNS = 24, ROWS = 16;
const SLOWEST = 0.15, QUICKEST = 0.065, QUICKER = 0.003;

interface Place { x: number; y: number }
type Way = Exclude<Key, "go">;
interface State {
  /** The head comes first. */
  body: Place[];
  way: Way;
  /** Turns that are still to be made, so that two quick ones both count. */
  turns: Way[];
  food: Place | undefined; eaten: number; since: number; dead: boolean;
}
const MOVE: Record<Way, Place> = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
const BACK: Record<Way, Way> = { up: "down", down: "up", left: "right", right: "left" };
const same = (a: Place, b: Place | undefined) => a.x === b?.x && a.y === b.y;

/** A free square, or none once the snake fills them all. */
function place(body: readonly Place[], random: Random): Place | undefined {
  const free = Array.from({ length: COLUMNS * ROWS }, (_, i) => ({ x: i % COLUMNS, y: Math.floor(i / COLUMNS) })).filter((p) => !body.some((b) => same(b, p)));
  return free[Math.floor(random() * free.length)];
}

function move(state: State, random: Random): void {
  state.way = state.turns.shift() ?? state.way;
  const [head] = state.body, by = MOVE[state.way], next = { x: head!.x + by.x, y: head!.y + by.y }, eats = same(next, state.food);
  // The end of the tail moves out of the way, unless the snake grows.
  const inWay = eats ? state.body : state.body.slice(0, -1);
  if (next.x < 0 || next.y < 0 || next.x >= COLUMNS || next.y >= ROWS || inWay.some((b) => same(b, next))) { state.dead = true; return; }
  state.body = [next, ...inWay];
  if (eats) { state.eaten++; state.food = place(state.body, random); }
}

const row = (x: number, y: number, length: number): Place[] => Array.from({ length }, (_, i) => ({ x: x - i, y }));

export const snake = game<State>({
  id: "snake", name: "Snake", about: "Eat, grow, and keep away from the walls and your own tail.",
  keys: "The arrow keys turn the snake.", touch: "Swipe the way you want to go.",
  width: COLUMNS * CELL, height: ROWS * CELL,
  start: (random) => {
    const body = row(7, 8, 4);
    return { body, way: "right", turns: [], food: place(body, random), eaten: 0, since: 0, dead: false };
  },
  step: (state, seconds, { pressed }, random) => {
    for (const key of pressed) {
      const last = state.turns.at(-1) ?? state.way;
      if (key !== "go" && key !== last && key !== BACK[last] && state.turns.length < 2) state.turns.push(key);
    }
    state.since += seconds;
    const wait = Math.max(QUICKEST, SLOWEST - QUICKER * state.eaten);
    if (state.since >= wait) { state.since -= wait; move(state, random); }
  },
  over: ({ dead, food }) => dead || !food,
  draw: (pen, { body, food, way }) => {
    body.forEach(({ x, y }, i) => pen.box("learned", x * CELL + (i ? 1 : 0), y * CELL + (i ? 1 : 0), CELL - (i ? 2 : 0), CELL - (i ? 2 : 0)));
    const { x, y } = body[0]!, by = MOVE[way];
    // Two eyes, on the side it is going to.
    for (const side of [-1, 1]) pen.box("ink", x * CELL + 4 + by.x * 2 + by.y * side * 2, y * CELL + 4 + by.y * 2 + by.x * side * 2, 2, 2);
    if (food) { pen.box("ahead", food.x * CELL + 2, food.y * CELL + 1, 6, 8); pen.box("ahead", food.x * CELL + 1, food.y * CELL + 2, 8, 6); }
  },
  score: ({ eaten }) => `${eaten} eaten`,
  record: { name: "Best", of: ({ eaten }) => eaten },
  end: ({ eaten, dead }) => (dead ? `You ate ${eaten}.` : "You filled the whole field."),
  sample: () => ({ body: [...row(16, 5, 7), { x: 10, y: 6 }, { x: 10, y: 7 }, { x: 10, y: 8 }, ...row(10, 9, 6)], way: "right", turns: [], food: { x: 20, y: 11 }, eaten: 9, since: 0, dead: false }),
});
