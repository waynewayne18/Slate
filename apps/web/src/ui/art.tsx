import { useEffect, useMemo, useRef, useState } from "react";
import { toPaths } from "../art/bitmap.ts";
import { useSettings } from "../app/settings.tsx";
import { drawCreature, SIZE, type Face } from "../art/creature.ts";
import { drawDiscs } from "../art/discs.ts";
import { flake } from "../art/flake.ts";
import { drawHourglass, HEIGHT, WIDTH } from "../art/hourglass.ts";
import { icons, type IconName } from "../art/icons.ts";

export type { IconName };

/** Decoration only: the button or text beside it says what it means. Sizes that are multiples of 12 stay sharp. */
export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  return <svg className="icon" viewBox="0 0 12 12" width={size} height={size} shapeRendering="crispEdges" aria-hidden="true"><path d={Object.values(toPaths(icons[name])).join("")} /></svg>;
}

/** The name with its snowflake. Screen readers get it as words. */
export function Logo() {
  const { p, b, w } = toPaths(flake);
  return <span className="logo"><span aria-hidden="true">Sn<svg viewBox="0 0 11 11" shapeRendering="crispEdges"><path d={p} fill="var(--learned)" /><path d={b} fill="var(--ahead)" /><path d={w} fill="#fff" /></svg>w <small>Study</small></span><span className="sr">Snow Study</span></span>;
}

const INKS: Record<string, string> = { "#b": "var(--ahead)", "%b": "var(--ahead-deep)", "#p": "var(--learned)", "%p": "var(--learned-deep)", o: "var(--creature-eye)", x: "var(--creature-hole)" };

/** A topic's own creature. It fills with the colour of what is learned, feet first, as `fill` goes from 0 to 1. */
export function Creature({ name, face, fill = 0, size = 64, motion }: { name: string; /** Instead of its own. */ face?: Face | undefined; fill?: number; size?: number; motion?: "hop" | "idle" }) {
  const parts = useMemo(() => {
    const edge = SIZE - Math.round(fill * SIZE);
    const isLearned = (x: number, y: number) => y >= edge || (fill > 0 && y === edge - 1 && (x + y) % 2 === 0);
    // Each skin pixel gets a letter of its own for its colour, so the paths can be joined up.
    const letters: Record<string, string> = { "#b": "a", "%b": "c", "#p": "d", "%p": "e" };
    const rows = drawCreature(name, face).map((row, y) => [...row].map((c, x) => letters[c + (isLearned(x, y) ? "p" : "b")] ?? c).join(""));
    const paths = toPaths(rows);
    return Object.entries(INKS).map(([key, ink]) => ({ ink, d: paths[letters[key] ?? key] })).filter((p) => p.d);
  }, [name, face, fill]);
  return <svg className={motion ? `creature ${motion}` : "creature"} viewBox={`0 0 ${SIZE} ${SIZE}`} width={size} height={size} shapeRendering="crispEdges" aria-hidden="true">{parts.map(({ ink, d }) => <path key={ink} d={d} fill={ink} />)}</svg>;
}

const SAND_MS = 150;
/** Sand that is ahead at the top, and learned once it has fallen. `share` goes from 0 to 1, and while it is running it turns over when that starts again. */
export function Hourglass({ share, running, cell }: { share: number; running: boolean; cell: number }) {
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    if (!running || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => setFrame((n) => n + 1), SAND_MS);
    return () => clearInterval(timer);
  }, [running]);
  const [before, setBefore] = useState(share), [turns, setTurns] = useState(0);
  if (share !== before) { setBefore(share); if (running && share < before) setTurns((n) => n + 1); }
  const { f, a, p } = toPaths(drawHourglass(share, running ? frame : undefined));
  // A new key plays the turn again.
  return <svg key={turns} className={turns ? "hourglass turned" : "hourglass"} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} width={WIDTH * cell} height={HEIGHT * cell} shapeRendering="crispEdges" aria-hidden="true"><path d={f} fill="var(--glass)" /><path d={a} fill="var(--ahead)" /><path d={p} fill="var(--learned)" /></svg>;
}

const FRAME_MS = 50;
/** Snow Study's picture: two discs sharing the middle. A new `distance` slides them there in steps. All sizes are in cells. */
export function Discs({ columns, rows, radius, distance, cell = 4 }: { columns: number; rows: number; radius: number; distance: number; cell?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const shown = useRef(distance);
  const { theme, colors } = useSettings().settings;
  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!context) return;
    const paint = () => {
      const style = getComputedStyle(document.documentElement);
      const inks = { learned: style.getPropertyValue("--learned"), ahead: style.getPropertyValue("--ahead") };
      context.clearRect(0, 0, columns, rows);
      drawDiscs(columns, rows, { radius, distance: shown.current }, (x, y, color) => { context.fillStyle = inks[color]; context.fillRect(x, y, 1, 1); });
    };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) shown.current = distance;
    paint();
    if (shown.current === distance) return;
    const timer = setInterval(() => {
      const left = distance - shown.current;
      shown.current = Math.abs(left) < 1 ? distance : shown.current + left / 3;
      paint();
      if (shown.current === distance) clearInterval(timer);
    }, FRAME_MS);
    return () => clearInterval(timer);
  }, [columns, rows, radius, distance, theme, colors]);
  return <canvas ref={canvas} className="discs" width={columns} height={rows} style={{ width: columns * cell, height: rows * cell }} aria-hidden="true" />;
}
