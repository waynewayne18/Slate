import { createContext, use, type ReactNode } from "react";
import type { Rate, Rating } from "@snow/shared";
import { useLearned } from "../features/snow-md/use-learned.ts";
import { useApi } from "./api-context.tsx";
import { problemOf, type Problem } from "./problem.ts";
import { useSettings } from "./settings.tsx";
import { useLoad } from "./use-load.ts";

interface Value { /** Whether the agent has learned something from them that the student hasn't seen yet. */ news: boolean; of: (what: Rating["what"], id: string) => Rating | undefined; rate: (rating: Rate) => Promise<Problem | undefined> }
const Context = createContext<Value | null>(null);
const sameAs = (what: Rating["what"], id: string) => (r: Rating) => r.what === what && r.id === id;

/** What the student thought of this topic's questions, cards and notes. */
export function RatingsProvider({ topic, children }: { topic: string; children: ReactNode }) {
  const api = useApi(), { settings } = useSettings(), load = useLoad(() => api.ratings(topic), topic), { look, news } = useLearned();
  const ratings = load.data ?? [];
  const rate = async ({ good, ...rating }: Rate) => {
    const others = ratings.filter((r) => !sameAs(rating.what, rating.id)(r));
    load.set(good === null ? others : [...others, { ...rating, good }]);
    try { await api.rate(topic, { ...rating, good }); } catch (error) { load.reload(); return problemOf(error); }
    // Nobody waits for this one. If it fails, the next rating tries again.
    if (settings.suggestions) look().catch(() => undefined);
    return undefined;
  };
  return <Context value={settings.ratings ? { news, of: (what, id) => ratings.find(sameAs(what, id)), rate } : null}>{children}</Context>;
}
/** Null while the thumbs are turned off in Settings, and outside a topic. */
export const useRatings = (): Value | null => use(Context);
