import { withLine, withoutLine, type Learned } from "@snow/shared";
import { useApi } from "../../app/api-context.tsx";
import { useKept } from "../../app/use-kept.ts";
import { useSnowDraft } from "../../app/use-snow-draft.ts";

interface Known { lines: Learned[] | undefined; /** Whether there is one that the student hasn't been shown yet. */ news: boolean }
const NONE: Known = { lines: undefined, news: false };

/** What the agent learned from the ratings and put in snow.md. What is typed there and not saved yet gets the same changes, or saving it would undo them. */
export function useLearned() {
  const api = useApi(), [known, setKnown] = useKept("learned", NONE), [, setDraft] = useSnowDraft();
  return {
    ...known,
    seen: () => setKnown((now) => (now.news ? { ...now, news: false } : now)),
    /** Asks whether there is anything new. */
    look: async () => {
      const lines = await api.learned();
      setKnown((before) => {
        const added = before.lines ? lines.filter(({ line }) => !before.lines!.some((l) => l.line === line)) : [];
        if (added.length) setDraft((draft) => (draft === null ? null : added.reduce((text, { line }) => (text.split("\n").includes(line) ? text : withLine(text, line)), draft)));
        return { lines, news: before.news || added.length > 0 };
      });
    },
    undo: async (line: string) => {
      await api.unlearn(line);
      setDraft((draft) => (draft === null ? null : withoutLine(draft, line)));
      setKnown((now) => ({ ...now, lines: now.lines?.filter((l) => l.line !== line) }));
    },
  };
}
