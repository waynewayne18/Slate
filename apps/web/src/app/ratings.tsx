import { createContext, use, type ReactNode } from "react";
import type { Rate, Rating, Suggestion } from "@slate/shared";
import { useApi } from "./api-context.tsx";
import { problemOf, type Problem } from "./problem.ts";
import { useSettings } from "./settings.tsx";
import { useKept, type Change } from "./use-kept.ts";
import { useLoad } from "./use-load.ts";

interface Value { of: (what: Rating["what"], id: string) => Rating | undefined; rate: (rating: Rate) => Promise<Problem | undefined> }
const Context = createContext<Value | null>(null);
const sameAs = (what: Rating["what"], id: string) => (r: Rating) => r.what === what && r.id === id;

/** The line that the agent suggests for slate.md, if there is one. */
export const useSuggestion = (): [Suggestion | null, Change<Suggestion | null>] => useKept<Suggestion | null>("suggestion", null);

/** What the student thought of this topic's questions, cards and notes. */
export function RatingsProvider({ topic, children }: { topic: string; children: ReactNode }) {
  const api = useApi(), { settings } = useSettings(), load = useLoad(() => api.ratings(topic), topic), [, suggest] = useSuggestion();
  const ratings = load.data ?? [];
  const rate = async ({ good, ...rating }: Rate) => {
    const others = ratings.filter((r) => !sameAs(rating.what, rating.id)(r));
    load.set(good === null ? others : [...others, { ...rating, good }]);
    try { await api.rate(topic, { ...rating, good }); } catch (error) { load.reload(); return problemOf(error); }
    // Nobody waits for this one. If it fails, the next rating tries again.
    if (settings.suggestions) api.suggestion().then(suggest, () => undefined);
    return undefined;
  };
  return <Context value={settings.ratings ? { of: (what, id) => ratings.find(sameAs(what, id)), rate } : null}>{children}</Context>;
}
/** Null while the thumbs are turned off in Settings, and outside a topic. */
export const useRatings = (): Value | null => use(Context);
