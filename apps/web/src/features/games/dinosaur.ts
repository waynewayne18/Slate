import type { Random } from "@slate/engine";
import { game } from "./game.ts";

const WIDTH = 240, HEIGHT = 110, GROUND = 94, AT = 22;
const START_SPEED = 105, FASTER = 2.6, TOP_SPEED = 260, POINTS_PER_PIXEL = 0.1;
const JUMP = 265, FALL = 820, DROP = 1500, /** Letting go early makes a lower jump. */ SHORT = 105;
const BIRDS_FROM = 250;

const HEAD = ["........######..", ".......########.", ".......##.#####.", ".......########.", ".......########.", ".......#####....", ".......#######..", "#.....#####.....", "##...######.....", "###.#########...", "###########.#...", "###########.....", ".#########......", "..#######.......", "...#####........"];
const RUN = [[...HEAD, "...##.##........", "...#...#........", "...##..........."], [...HEAD, "...##.##........", "....#..#........", ".......##......."]];
const STAND = [...HEAD, "...##.##........", "...#...#........", "...##..##......."];
const LOW = ["..............######..", "#............########.", "##..##.######.##.#####", "######################", ".################.....", "..#############.####..", "...############......."];
const DUCK = [[...LOW, "....##..##............", "....#....##..........."], [...LOW, "....##...##...........", ".....##..#............"]];
const CACTI = [
  ["...##...", "...##..#", "#..##..#", "#..##..#", "#..#####", "##.##...", ".####...", "...##...", "...##...", "...##...", "...##...", "...##..."],
  [".....##.....", ".....##.....", ".....##..##.", ".##..##..##.", ".##..##..##.", ".##..##..##.", ".##..######.", ".##..#####..", ".######.....", "..#####.....", ".....##.....", ".....##.....", ".....##.....", ".....##.....", ".....##.....", ".....##.....", ".....##....."],
  ["..#.......##....", "..#..#....##....", "#.#..#.#..##..#.", "#.#..#.#..##..#.", "#.####.##.##..#.", "###.....####.##.", "..#.......####..", "..#.......##....", "..#.......##....", "..#.......##....", "..#.......##...."],
] as const;
const BIRD = [["......##........", "...##.###.......", "..###.####......", ".####.#####.....", "################", "......#########.", ".......#####....", "................", "................"], ["................", "...##...........", "..###...........", ".####...........", "################", "......#########.", ".....######.....", ".....###........", ".....#.........."]];
/** At the height of the head, so it is ducked under, or low, so it is jumped over. */
const HEIGHTS = [GROUND - 24, GROUND - 11];

interface Hurdle { kind: "cactus" | "bird"; x: number; y: number; shape: number }
interface State {
  /** How high off the ground its feet are, and how fast it is going up. */
  up: number; speed: number; ducks: boolean;
  /** How far it has run, in pixels. */
  run: number; hurdles: Hurdle[]; /** How far the next hurdle is behind the last. */ gap: number; dead: boolean;
}

const pace = ({ run }: Pick<State, "run">) => Math.min(TOP_SPEED, START_SPEED + (run / 100) * FASTER);
const points = ({ run }: Pick<State, "run">) => Math.floor(run * POINTS_PER_PIXEL);
const beat = (run: number, every: number) => Math.floor(run / every) % 2 as 0 | 1;
const picture = ({ kind, shape }: Hurdle, run: number): readonly string[] => (kind === "bird" ? BIRD[beat(run, 30)]! : CACTI[shape]!);

const body = (state: State): readonly string[] => (state.ducks && state.up === 0 ? DUCK[beat(state.run, 14)]! : state.up > 0 || state.dead || !state.run ? STAND : RUN[beat(state.run, 14)]!);
/** Whether two pictures touch, pixel by pixel, so that a near miss is a miss. */
function touches(a: readonly string[], ax: number, ay: number, b: readonly string[], bx: number, by: number): boolean {
  const dx = Math.round(ax - bx), dy = Math.round(ay - by);
  return a.some((line, y) => { const other = b[y + dy]; return other !== undefined && [...line].some((dot, x) => dot === "#" && other[x + dx] === "#"); });
}

function next(state: State, random: Random): Hurdle {
  const bird = points(state) >= BIRDS_FROM && random() < 0.3, shape = Math.floor(random() * CACTI.length);
  return bird ? { kind: "bird", x: WIDTH, y: HEIGHTS[Math.floor(random() * HEIGHTS.length)]!, shape: 0 } : { kind: "cactus", x: WIDTH, y: GROUND - CACTI[shape]!.length, shape };
}

export const dinosaur = game<State>({
  id: "dinosaur", name: "Dinosaur run", about: "Jump over the cacti and duck under the birds. It keeps getting faster.",
  keys: "Space or Up jumps, and Down ducks.", touch: "Tap to jump. Swipe down and hold to duck.",
  width: WIDTH, height: HEIGHT,
  start: () => ({ up: 0, speed: 0, ducks: false, run: 0, hurdles: [], gap: 60, dead: false }),
  step: (state, seconds, { held, pressed }, random) => {
    const wantsUp = held.has("up") || held.has("go");
    state.ducks = held.has("down");
    if (state.up === 0 && !state.ducks && (wantsUp || pressed.includes("up") || pressed.includes("go"))) state.speed = JUMP;
    if (state.up > 0 && !wantsUp) state.speed = Math.min(state.speed, SHORT);
    if (state.up > 0 || state.speed > 0) {
      state.up += state.speed * seconds;
      state.speed -= (state.ducks ? DROP : FALL) * seconds;
      if (state.up <= 0) { state.up = 0; state.speed = 0; }
    }
    const moved = pace(state) * seconds;
    state.run += moved; state.gap -= moved;
    for (const hurdle of state.hurdles) hurdle.x -= hurdle.kind === "bird" ? moved * 1.12 : moved;
    state.hurdles = state.hurdles.filter((h) => h.x > -20);
    if (state.gap <= 0) {
      state.hurdles.push(next(state, random));
      // Far enough apart to land and jump again, however fast it goes.
      state.gap = pace(state) * (0.95 + random() * 0.9);
    }
    const shape = body(state), top = GROUND - state.up - shape.length;
    state.dead = state.hurdles.some((h) => touches(shape, AT, top, picture(h, state.run), h.x, h.y));
  },
  over: ({ dead }) => dead,
  draw: (pen, state) => {
    const { run, hurdles, up } = state;
    // The clouds are further away, so they go by more slowly.
    for (const [x, y] of [[40, 16], [150, 26], [250, 12]] as const) { const at = WIDTH + 30 - ((run * 0.2 + x) % (WIDTH + 60)); pen.box("line", at, y, 22, 3); pen.box("line", at + 5, y - 3, 11, 3); }
    pen.box("soft", 0, GROUND, WIDTH, 1);
    for (let i = 0; i < 9; i++) pen.box("line", WIDTH - ((run + i * 31) % (WIDTH + 8)), GROUND + 4 + (i % 3) * 3, 3 + (i % 2) * 3, 1);
    for (const hurdle of hurdles) pen.sprite("ahead", picture(hurdle, run), hurdle.x, hurdle.y);
    const shape = body(state);
    pen.sprite("learned", shape, AT, GROUND - up - shape.length);
  },
  score: (state) => String(points(state)).padStart(5, "0"),
  record: { name: "Best", of: points },
  end: (state) => `You ran ${points(state).toLocaleString("en-GB")}.`,
  sample: () => ({ up: 26, speed: 0, ducks: false, run: 3000, hurdles: [{ kind: "cactus", x: 46, y: GROUND - CACTI[0].length, shape: 0 }, { kind: "cactus", x: 178, y: GROUND - CACTI[1].length, shape: 1 }, { kind: "bird", x: 116, y: GROUND - 56, shape: 0 }], gap: 99, dead: false }),
});
