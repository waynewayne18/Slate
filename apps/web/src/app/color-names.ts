import type { Colors } from "@slate/shared";

/** What to call the two colours of a pair in a sentence. */
export function colorNames(colors: Colors): { learned: string; ahead: string } {
  const [learned, ahead] = colors.split("-").map((name) => (name === "darkred" ? "dark red" : name)) as [string, string];
  return { learned, ahead };
}
export const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);
