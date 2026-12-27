import { useStored, type Change } from "../../app/use-kept.ts";

/** What is typed in slate.md and not saved yet. Null when nothing is. */
export const useSlateDraft = (): [string | null, Change<string | null>] => useStored<string | null>("slate-md", null);
