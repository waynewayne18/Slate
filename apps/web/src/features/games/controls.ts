import type { PointerEvent } from "react";
import type { Input, Key } from "./game.ts";

const KEYS: Record<string, Key> = { ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down", ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right", Space: "go" };
/** How far a finger has to go before it is a swipe. */
const SWIPE = 22;

/** Collects what the keyboard, the mouse and a finger do between two steps of a game. */
export class Controls {
  private readonly held = new Set<Key>();
  private pressed: Key[] = [];
  private point: number | undefined;
  private from: { x: number; y: number } | undefined;

  /** What happened since it was last asked. */
  take(): Input {
    const { held, pressed, point } = this;
    this.pressed = [];
    return { held, pressed, point };
  }
  clear(): void { this.held.clear(); this.pressed = []; this.point = undefined; this.from = undefined; }

  /** Says whether the key belongs to the game, so that the page doesn't scroll as well. */
  key(code: string, down: boolean): boolean {
    const key = KEYS[code];
    if (!key) return false;
    if (down && !this.held.has(key)) this.press(key);
    if (!down) this.held.delete(key);
    // From here on the keyboard has it, until the mouse moves again.
    if (down) this.point = undefined;
    return true;
  }
  private press(key: Key): void { this.held.add(key); this.pressed.push(key); }

  down(event: PointerEvent<HTMLElement>): void {
    this.from = { x: event.clientX, y: event.clientY };
    this.press("go");
    this.move(event);
  }
  move({ clientX: x, clientY: y, currentTarget }: PointerEvent<HTMLElement>): void {
    const box = currentTarget.getBoundingClientRect();
    this.point = (y - box.top) / box.height;
    if (!this.from) return;
    const dx = x - this.from.x, dy = y - this.from.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE) return;
    this.held.clear();
    this.press(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up");
    this.from = { x, y };
  }
  up(): void { this.from = undefined; this.held.clear(); }
}
