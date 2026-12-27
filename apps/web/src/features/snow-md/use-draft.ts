import { useStored, type Change } from "../../app/use-kept.ts";

/** What is typed in snow.md and not saved yet. Null when nothing is. */
export const useSnowDraft = (): [string | null, Change<string | null>] => useStored<string | null>("slate-md", null);
