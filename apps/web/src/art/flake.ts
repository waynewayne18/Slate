/** Snow Study's snowflake. "p" is learned, "b" is ahead and "w" is white. */

/** The one in the name, where it stands for the o. */
export const flake = [
  "....p.p....",
  ".p...p...b.",
  "..p..p..b..",
  "...p.p.b...",
  "p...ppb...b",
  ".ppppwbbbb.",
  "p...pbb...b",
  "...p.b.b...",
  "..p..b..b..",
  ".p...b...b.",
  "....b.b....",
];

/** The one on the app's icon, drawn again for each size so that its lines stay thick enough. `size` is even. */
export function drawFlake(size: number): string[] {
  const middle = (size - 1) / 2, twig = size < 16 ? 1.5 : size < 20 ? 2.5 : 3.5, fork = size / 4, arm = size * 0.37, thick = size < 20 ? 0 : 1;
  const row = (y: number) => Array.from({ length: size }, (_, x) => {
    const across = Math.abs(x - middle), down = Math.abs(y - middle), near = Math.min(across, down), far = Math.max(across, down);
    const drawn = near < 1 || (far - near <= thick && far <= arm) || (Math.abs(far - near - Math.round(fork)) <= thick / 2 && near <= twig);
    return !drawn ? "." : far < 1 ? "w" : x < middle ? "p" : "b";
  });
  return Array.from({ length: size }, (_, y) => row(y).join(""));
}
