import type { RecallRequest } from "@snow/shared";
import { useApi } from "../../app/api-context.tsx";
import { problemOf, type Problem } from "../../app/problem.ts";
import { useKept, useStored } from "../../app/use-kept.ts";

interface State { checking?: boolean; problem?: Problem; /** The id of the one on screen. Without it, the student can write. */ shown?: string }
const START: State = {}, BLANK: RecallRequest = { text: "" };

/** What the student is writing from memory, which is still there after a restart, and the check, which goes on while they look at another tab. */
export function useRecall(topic: string) {
  const api = useApi(), [state, set] = useKept(`recall/${topic}`, START), [draft, setDraft] = useStored(`recall-draft/${topic}`, BLANK);
  return {
    ...state, draft, setDraft, show: (shown?: string) => set(shown ? { shown } : START),
    check: async () => {
      if (state.checking) return;
      set({ checking: true });
      try {
        const { id } = await api.checkRecall(topic, draft);
        setDraft(BLANK);
        set({ shown: id });
      } catch (error) { set({ problem: problemOf(error) }); }
    },
  };
}
