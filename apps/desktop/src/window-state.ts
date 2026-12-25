import { readFileSync, writeFileSync } from "node:fs";

export interface Area { x: number; y: number; width: number; height: number }
export interface WindowState {
  /** Where the window was. Missing the first time. */
  area?: Area;
  maximised: boolean;
  zoom: number;
  /** The colour behind the page, so the window opens in it before the page has drawn anything. */
  ground: string;
}
const FIRST: WindowState = { maximised: false, zoom: 1, ground: "#000000" };
const SIZE = { width: 1280, height: 860 };
/** How much of the title bar must be on a screen for someone to take hold of it. */
const GRIP = { width: 120, height: 40 };

export function readState(file: string): WindowState {
  try { return { ...FIRST, ...(JSON.parse(readFileSync(file, "utf8")) as Partial<WindowState>) }; } catch { return FIRST; }
}
export function saveState(file: string, state: WindowState): void {
  // Forgetting where the window was is not worth an error message.
  try { writeFileSync(file, JSON.stringify(state)); } catch { /* as above */ }
}

/** Where to open the window. The screen it was on may have been unplugged since, so an unreachable place is forgotten. */
export function placeWindow(saved: Area | undefined, screens: readonly [Area, ...Area[]]): Partial<Area> & typeof SIZE {
  const reachable = saved && screens.some((screen) =>
    Math.min(saved.x + saved.width, screen.x + screen.width) - Math.max(saved.x, screen.x) >= GRIP.width
    && saved.y >= screen.y && saved.y + GRIP.height <= screen.y + screen.height);
  if (reachable) return saved;
  const [main] = screens;
  return { width: Math.min(SIZE.width, main.width), height: Math.min(SIZE.height, main.height) };
}
