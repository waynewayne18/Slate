import type { More, TopicDetail } from "@slate/shared";
import { useApi } from "../../app/api-context.tsx";
import { problemOf, type Problem } from "../../app/problem.ts";
import { useKept } from "../../app/use-kept.ts";

interface Writing { /** What is being written now. */ writing?: More["what"]; /** How the last go ended. */ ended?: { what: More["what"]; added: number; problem?: Problem } }
const START: Writing = {};

/** Has the AI write more cards or questions. That takes a while, so it goes on while the student looks at another tab. */
export function useMore({ id }: TopicDetail, reload: () => void) {
  const api = useApi(), [{ writing, ended }, set] = useKept(`more/${id}`, START);
  const count = async (what: More["what"]) => (await api.topic(id)).made[what];
  return {
    writing, ended, forget: () => set(START),
    write: async (more: More) => {
      if (writing) return;
      const { what } = more;
      set({ writing: what });
      let before: number | undefined;
      try {
        before = await count(what);
        set({ ended: { what, added: await api.writeMore(id, more) } });
      } catch (error) {
        // Whatever was finished before it stopped is saved.
        const added = before === undefined ? 0 : await count(what).then((now) => now - before!, () => 0);
        set({ ended: { what, added, problem: problemOf(error) } });
      }
      reload();
    },
  };
}
