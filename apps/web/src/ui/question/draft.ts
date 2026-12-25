import { stored, useStored } from "../../app/use-kept.ts";

const key = (draft: string) => `answer/${draft}`;
/** An answer that has been started but not accepted yet. */
export const useDraft = (draft: string) => useStored(key(draft), "");
export const readDraft = (draft: string) => stored.get(key(draft), "");
export const keepDraft = (draft: string, answer: string) => stored.set(key(draft), answer, "");
export const dropDraft = (draft: string) => keepDraft(draft, "");
