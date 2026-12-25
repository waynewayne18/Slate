import { drawing } from "../../sample.ts";

const at: Record<number, [number, number]> = { 2: [130, 260], 3: [270, 260], 4: [130, 160], 6: [270, 160], 8: [70, 55], 12: [210, 55] };
const lines = [[2, 4], [2, 6], [3, 6], [4, 8], [4, 12], [6, 12]] as const;
export const divides = drawing(340, 310,
  `Hasse diagram with six elements in three rows. Bottom row: 2 and 3. Middle row: 4 and 6. Top row: 8 and 12. Lines join ${lines.map(([a, b]) => `${a} to ${b}`).join(", ")}.`,
  lines.map(([a, b]) => `<path d="M${at[a]!.join(" ")} ${at[b]!.join(" ")}" stroke="#000" stroke-width="2"/>`).join("")
  + Object.entries(at).map(([n, [x, y]]) => `<circle cx="${x}" cy="${y}" r="21" fill="#fff" stroke="#3d8bff" stroke-width="4"/><text x="${x}" y="${y + 6}" font-weight="bold">${n}</text>`).join(""));
