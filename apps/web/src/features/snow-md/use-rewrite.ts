import type { Rewrite, SnowMd, TopicDetail } from "@snow/shared";
import { useApi } from "../../app/api-context.tsx";
import { problemOf, type Problem } from "../../app/problem.ts";
import { useKept } from "../../app/use-kept.ts";
import { useRewrites } from "../../app/use-rewrites.ts";
import { withLine } from "./line.ts";
import { useSnowDraft } from "./use-draft.ts";

type What = Rewrite["what"];
/** What the student agreed to. */
export interface Agreed { rewrite: readonly What[]; request: string; categoryId?: string; /** To add to snow.md first. */ line: string }
interface Doing {
  /** What is being written now. "snow.md" comes first, so that the rest already follows it. */
  now?: What | "snow.md";
  ended?: { done: { what: What; count: number }[]; /** Whether the line went into snow.md and is in use. */ added: boolean; refused?: SnowMd["refused"]; problem?: Problem };
}
const START: Doing = {};

/** Carries out a change that the student agreed to. It goes on while they look at another tab. */
export function useRewrite({ id }: TopicDetail, reload: () => void) {
  const api = useApi(), [doing, set] = useKept(`rewrite/${id}`, START), [, count] = useRewrites(id), [, setDraft] = useSnowDraft();
  return {
    ...doing, forget: () => set(START),
    run: async ({ rewrite, request, categoryId, line }: Agreed) => {
      if (doing.now) return;
      const ended: NonNullable<Doing["ended"]> = { done: [], added: false };
      try {
        if (line) {
          set({ now: "snow.md" });
          setDraft((draft) => (draft === null ? null : withLine(draft, line)));
          const saved = await api.saveSnowMd(withLine((await api.snowMd()).text, line));
          ended.added = !saved.refused.length;
          if (saved.refused.length) ended.refused = saved.refused;
        }
        for (const what of rewrite) {
          set({ now: what });
          ended.done.push({ what, count: await api.rewrite(id, { what, request, ...(categoryId ? { categoryId } : {}) }) });
          count((n) => n + 1);
        }
      } catch (error) {
        ended.problem = problemOf(error);
        // Some parts can have been finished before it stopped.
        count((n) => n + 1);
      }
      set({ ended });
      reload();
    },
  };
}
