import { useKept, type Change } from "./use-kept.ts";

/** How often a topic's cards, questions or notes have been written again since Snow Study opened. A list loads again when this changes, because its length may not have. */
export const useRewrites = (topic: string): [number, Change<number>] => useKept(`rewrites/${topic}`, 0);
