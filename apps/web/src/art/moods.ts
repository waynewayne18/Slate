import type { Mood } from "@slate/shared";
import type { Face } from "./creature.ts";

const SMILING = { at: 3, rows: [".x.", "x.x"] }, WIDE = { at: 3, rows: ["ooo", "oxo", "ooo"] };

/** Perry's face for each mood. Calm is the face Perry was born with. */
export const faces: Readonly<Record<Exclude<Mood, "calm">, Face>> = {
  sad: {
    eyes: { at: 3, down: -1, rows: ["..x", "xx.", "ooo", "oxx"] }, mouth: { at: 5, down: -1, rows: [".xx", "x.."] },
    extra: [{ at: 3, down: 7, rows: ["o"] }, { at: 12, down: 8, rows: ["o", "o"] }],
  },
  glad: { eyes: SMILING, mouth: { at: 4, down: -1, rows: ["xxxx", ".xoo"] } },
  happy: { eyes: SMILING, mouth: { at: 5, down: -1, rows: ["x..", ".xx"] } },
  cross: { eyes: { at: 2, down: -1, rows: ["xx..", ".oxx", ".oox", ".oxx"] }, mouth: { at: 5, down: -1, rows: ["xxx", "xox"] } },
  excited: { eyes: WIDE, mouth: { at: 6, down: -1, rows: ["xx", "xx"] } },
  sleepy: { eyes: { at: 3, down: 1, rows: ["xxx"] }, mouth: { at: 7, rows: ["x"] }, extra: [{ at: 13, rows: ["%%.", ".%.", ".%%"] }] },
  grumpy: { eyes: { at: 3, rows: ["xxx", "oxx"] }, mouth: { at: 5, down: -1, rows: [".xx", "x.."] } },
  silly: { eyes: WIDE, mouth: { at: 5, down: -1, rows: ["xxx"] }, extra: [{ at: 10, down: 4, rows: ["###", "xxx", "###"] }, { at: 8, down: 8, rows: ["%%", "%%"] }] },
  cool: { eyes: { at: 2, rows: ["xxxxxx", ".xoxx.", ".xxxx."] }, mouth: { at: 6, rows: ["xx"] }, extra: [{ at: 10, down: 7, rows: ["x"] }] },
};
