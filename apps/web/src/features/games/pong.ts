import { TUTOR } from "@slate/shared";
import { game } from "./game.ts";

const WIDTH = 240, HEIGHT = 150, PADDLE = 28, THICK = 5, GAP = 8, BALL = 5, TO_WIN = 7;
const START_SPEED = 110, FASTER = 1.05, TOP_SPEED = 260, PLAYER_SPEED = 170, REST = 0.8;

interface Side { y: number; points: number }
interface State {
  you: Side; perry: Side;
  ball: { x: number; y: number; dx: number; dy: number };
  /** Seconds until the ball leaves the middle. */
  wait: number; rally: number; longest: number;
}

const limit = (value: number, most: number) => Math.min(most, Math.max(0, value));
const overlaps = (paddle: Side, y: number) => y + BALL >= paddle.y && y <= paddle.y + PADDLE;

function serve(state: State, towards: 1 | -1, random: () => number): void {
  state.ball = { x: (WIDTH - BALL) / 2, y: 20 + random() * (HEIGHT - 40), dx: towards * START_SPEED, dy: (random() - 0.5) * START_SPEED };
  state.wait = REST; state.rally = 0;
}

/** Sends the ball back, steeper the further from the middle of the paddle it came down, and a little faster each time. */
function hit(state: State, paddle: Side, towards: 1 | -1): void {
  const { ball } = state, speed = Math.min(TOP_SPEED, Math.abs(ball.dx) * FASTER), where = (ball.y + BALL / 2 - paddle.y - PADDLE / 2) / (PADDLE / 2);
  ball.dx = towards * speed; ball.dy = where * speed * 0.85;
  state.longest = Math.max(state.longest, ++state.rally);
}

export const pong = game<State>({
  id: "pong", name: "Pong", about: `Play against ${TUTOR}. The first to ${TO_WIN} points wins.`,
  keys: "Up and Down move your paddle.", touch: "Slide your finger up and down.",
  width: WIDTH, height: HEIGHT,
  start: (random) => {
    const middle = (HEIGHT - PADDLE) / 2, state: State = { you: { y: middle, points: 0 }, perry: { y: middle, points: 0 }, ball: { x: 0, y: 0, dx: 0, dy: 0 }, wait: 0, rally: 0, longest: 0 };
    serve(state, random() < 0.5 ? 1 : -1, random);
    return state;
  },
  step: (state, seconds, { held, point }, random) => {
    const { you, perry, ball } = state, room = HEIGHT - PADDLE;
    const wish = (held.has("down") ? 1 : 0) - (held.has("up") ? 1 : 0);
    if (wish) you.y = limit(you.y + wish * PLAYER_SPEED * seconds, room);
    else if (point !== undefined) you.y = limit(point * HEIGHT - PADDLE / 2, room);
    // It gets quicker as you score, and never quick enough to reach every ball.
    const pace = (62 + 9 * you.points) * seconds, target = (ball.dx > 0 ? ball.y + BALL / 2 : HEIGHT / 2) - PADDLE / 2;
    perry.y = limit(perry.y + Math.max(-pace, Math.min(pace, target - perry.y)), room);

    if (state.wait > 0) { state.wait -= seconds; return; }
    ball.x += ball.dx * seconds; ball.y += ball.dy * seconds;
    if (ball.y < 0) { ball.y = -ball.y; ball.dy = Math.abs(ball.dy); }
    if (ball.y > HEIGHT - BALL) { ball.y = 2 * (HEIGHT - BALL) - ball.y; ball.dy = -Math.abs(ball.dy); }
    const left = GAP + THICK, right = WIDTH - GAP - THICK - BALL;
    if (ball.dx < 0 && ball.x <= left && ball.x > GAP - BALL && overlaps(you, ball.y)) { ball.x = left; hit(state, you, 1); }
    else if (ball.dx > 0 && ball.x >= right && ball.x < WIDTH - GAP && overlaps(perry, ball.y)) { ball.x = right; hit(state, perry, -1); }
    else if (ball.x < -BALL) { perry.points++; serve(state, -1, random); }
    else if (ball.x > WIDTH) { you.points++; serve(state, 1, random); }
  },
  over: ({ you, perry }) => Math.max(you.points, perry.points) >= TO_WIN,
  draw: (pen, { you, perry, ball }) => {
    for (let y = 3; y < HEIGHT; y += 12) pen.box("line", WIDTH / 2 - 1, y, 2, 6);
    pen.box("learned", GAP, you.y, THICK, PADDLE);
    pen.box("ahead", WIDTH - GAP - THICK, perry.y, THICK, PADDLE);
    pen.box("ink", ball.x, ball.y, BALL, BALL);
  },
  score: ({ you, perry }) => `You ${you.points}, ${TUTOR} ${perry.points}`,
  against: ({ you, perry }) => ({ you: you.points, perry: perry.points, toWin: TO_WIN }),
  record: { name: "Longest rally", of: ({ longest }) => longest },
  end: ({ you, perry }) => (you.points > perry.points ? `You won ${you.points} to ${perry.points}.` : `${TUTOR} won ${perry.points} to ${you.points}.`),
  sample: () => ({ you: { y: 74, points: 3 }, perry: { y: 34, points: 2 }, ball: { x: 84, y: 66, dx: 1, dy: 1 }, wait: 0, rally: 0, longest: 0 }),
});
