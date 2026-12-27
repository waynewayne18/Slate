import type { Game, Paint, Pen } from "./game.ts";

/** How many of the screen's pixels one pixel of a game is drawn with, before the browser fits the picture to the page. */
const SCALE = 4;

/** Paints one moment of a game in the student's colours. They are read from the page each time a new brush is made. */
export function brush(canvas: HTMLCanvasElement, { width, height }: Game): (draw: (pen: Pen) => void) => void {
  canvas.width = width * SCALE; canvas.height = height * SCALE;
  const context = canvas.getContext("2d")!, style = getComputedStyle(canvas), colors = new Map<Paint | "ground", string>();
  const color = (name: Paint | "ground") => { let found = colors.get(name); if (!found) colors.set(name, found = style.getPropertyValue(`--${name}`).trim()); return found; };
  const box: Pen["box"] = (paint, x, y, w, h) => { context.fillStyle = color(paint); context.fillRect(Math.round(x) * SCALE, Math.round(y) * SCALE, Math.round(w) * SCALE, Math.round(h) * SCALE); };
  const pen: Pen = {
    box,
    sprite: (paint, rows, x, y) => { rows.forEach((row, down) => { for (const run of row.matchAll(/#+/g)) box(paint, Math.round(x) + run.index, Math.round(y) + down, run[0].length, 1); }); },
  };
  return (draw) => {
    context.fillStyle = color("ground"); context.fillRect(0, 0, canvas.width, canvas.height);
    draw(pen);
  };
}
