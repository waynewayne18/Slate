import type { CardMarks } from "@snow/shared";
import { useApi } from "../../app/api-context.tsx";
import { useLoad } from "../../app/use-load.ts";

const NONE: CardMarks = {};

/** Which cards the student knew. A mark shows at once and is saved behind it. */
export function useMarks(topic: string): { marks: CardMarks; mark: (card: string, known: boolean) => void } {
  const api = useApi(), load = useLoad(() => api.cardMarks(topic), topic), marks = load.data ?? NONE;
  return { marks, mark: (card, known) => {
    load.set({ ...marks, [card]: known ? "known" : "missed" });
    // If it can't be saved, what was saved before shows again.
    api.markCard(topic, card, known).catch(load.reload);
  } };
}
