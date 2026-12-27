import { useEffect } from "react";
import type { Perry } from "@slate/shared";
import { useApi } from "./api-context.tsx";
import { useLoad, useRepeat } from "./use-load.ts";

const MINUTE = 60_000, CALM: Perry = { mood: "calm" };

/** How Perry feels. It is asked again every minute, and with each new `version`. */
export function usePerry(version: unknown = 0): Perry {
  const api = useApi(), { data, reload } = useLoad(() => api.perry(), "perry", version);
  useRepeat(reload, MINUTE, true);
  return data ?? CALM;
}

/** Counts a tab where the student only reads as studying, once it has been open for a minute. Answers, chats and the timer leave traces of their own. */
export function useReading(on: boolean, topic: string): void {
  const api = useApi();
  useEffect(() => {
    if (!on) return;
    // Nobody waits for this one, and the next visit tries again.
    const timer = setTimeout(() => { if (!document.hidden) api.noteReading().catch(() => undefined); }, MINUTE * 0.9);
    return () => clearTimeout(timer);
  }, [api, on, topic]);
}
