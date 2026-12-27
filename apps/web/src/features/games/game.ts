import type { Random } from "@slate/engine";
import type { Standing } from "./banter.ts";

export type Key = "up" | "down" | "left" | "right" | "go";
export interface Input {
  held: ReadonlySet<Key>;
  /** Pressed since the last step, in order. */
  pressed: readonly Key[];
  /** How far down the picture a finger or the mouse is, from 0 to 1. */
  point?: number | undefined;
}
/** The names of the chosen colours, so that a game never knows which ones they are. */
export type Paint = "learned" | "ahead" | "ink" | "soft" | "line" | "raise";
export interface Pen {
  box(paint: Paint, x: number, y: number, width: number, height: number): void;
  /** Draws every "#" of a picture as one pixel. */
  sprite(paint: Paint, rows: readonly string[], x: number, y: number): void;
}

/** A game's rules and looks. It knows nothing of the page, the keyboard or the clock. The state is changed in place. */
export interface Game<State = unknown> {
  id: string; name: string; about: string;
  /** How to play it with a keyboard, and with a finger. */
  keys: string; touch: string;
  /** In its own pixels. */
  width: number; height: number;
  start(random: Random): State;
  /** `seconds` is never more than one frame. */
  step(state: State, seconds: number, input: Input, random: Random): void;
  over(state: State): boolean;
  draw(pen: Pen, state: State): void;
  /** What is shown above the picture. */
  score(state: State): string;
  /** The points, in a game that has Perry as the opponent. Perry then sits beside it and talks. */
  against?(state: State): Standing;
  /** What the record is about, and this go's value for it. */
  record: { name: string; of(state: State): number };
  /** What is said at the end. */
  end(state: State): string;
  /** A moment worth showing in the hub. */
  sample(random: Random): State;
}
/** Hides the kind of state, so that all games fit in one list. */
export const game = <State>(rules: Game<State>): Game => rules as unknown as Game;
