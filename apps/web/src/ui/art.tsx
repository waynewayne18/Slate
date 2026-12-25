import { useEffect, useMemo, useRef } from "react";
import { toPaths } from "../art/bitmap.ts";
import { drawCreature, SIZE } from "../art/creature.ts";
import { drawDiscs } from "../art/discs.ts";
import { icons, logo, type IconName } from "../art/icons.ts";

export type { IconName };

/** Decoration only: the button or text beside it says what it means. Sizes that are multiples of 12 stay sharp. */
export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  return <svg className="icon" viewBox="0 0 12 12" width={size} height={size} shapeRendering="crispEdges" aria-hidden="true"><path d={Object.values(toPaths(icons[name])).join("")} /></svg>;
}

export function Logo({ width = 52 }: { width?: number }) {
  const { p, b } = toPaths(logo);
  return <svg className="icon" viewBox="0 0 26 14" width={width} height={(width * 14) / 26} shapeRendering="crispEdges" aria-hidden="true"><path d={p} fill="var(--pink)" /><path d={b} fill="var(--blue)" /></svg>;
}

const INKS: Record<string, string> = { "#b": "var(--blue)", "%b": "var(--blue-deep)", "#p": "var(--pink)", "%p": "var(--pink-deep)", o: "var(--creature-eye)", x: "var(--creature-hole)" };

/** A topic's own creature. It fills from blue to pink, feet first, as `fill` goes from 0 to 1. */
export function Creature({ name, fill = 0, size = 64, motion }: { name: string; fill?: number; size?: number; motion?: "hop" | "idle" }) {
  const parts = useMemo(() => {
    const edge = SIZE - Math.round(fill * SIZE);
    const isPink = (x: number, y: number) => y >= edge || (fill > 0 && y === edge - 1 && (x + y) % 2 === 0);
    // Each skin pixel gets a letter of its own for its colour, so the paths can be joined up.
    const letters: Record<string, string> = { "#b": "a", "%b": "c", "#p": "d", "%p": "e" };
    const rows = drawCreature(name).map((row, y) => [...row].map((c, x) => letters[c + (isPink(x, y) ? "p" : "b")] ?? c).join(""));
    const paths = toPaths(rows);
    return Object.entries(INKS).map(([key, ink]) => ({ ink, d: paths[letters[key] ?? key] })).filter((p) => p.d);
  }, [name, fill]);
  return <svg className={motion ? `creature ${motion}` : "creature"} viewBox={`0 0 ${SIZE} ${SIZE}`} width={size} height={size} shapeRendering="crispEdges" aria-hidden="true">{parts.map(({ ink, d }) => <path key={ink} d={d} fill={ink} />)}</svg>;
}

const FRAME_MS = 50;
/** Slate's picture: a pink and a blue disc sharing the middle. A new `distance` slides them there in steps. All sizes are in cells. */
export function Discs({ columns, rows, radius, distance, cell = 4 }: { columns: number; rows: number; radius: number; distance: number; cell?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const shown = useRef(distance);
  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!context) return;
    const paint = () => {
      const style = getComputedStyle(document.documentElement);
      const inks = { pink: style.getPropertyValue("--pink"), blue: style.getPropertyValue("--blue") };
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
  }, [columns, rows, radius, distance]);
  return <canvas ref={canvas} className="discs" width={columns} height={rows} style={{ width: columns * cell, height: rows * cell }} aria-hidden="true" />;
}
