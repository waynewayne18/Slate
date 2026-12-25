import { useCallback, useEffect, useEffectEvent, useState } from "react";
import { problemOf, type Problem } from "./problem.ts";

export interface Loaded<T> { data?: T; error?: string; reload: () => void; set: (data: T) => void }

/** Loads on mount and whenever `key` changes. A new `version` loads again but leaves the old data on screen until it arrives. */
export function useLoad<T>(load: () => Promise<T>, key: string, version: unknown = 0): Loaded<T> {
  const [state, setState] = useState<{ key: string; data?: T; error?: string }>({ key });
  const [turn, setTurn] = useState(0);
  const start = useEffectEvent(load);
  useEffect(() => {
    let live = true;
    start().then((data) => live && setState({ key, data }), (e: Error) => live && setState((s) => s.key === key && s.data !== undefined ? s : { key, error: e.message }));
    return () => { live = false; };
  }, [key, version, turn]);
  const { data, error } = state.key === key ? state : { data: undefined, error: undefined };
  return { ...(data === undefined ? {} : { data }), ...(error === undefined ? {} : { error }), reload: useCallback(() => setTurn((n) => n + 1), []), set: (next) => setState({ key, data: next }) };
}

/** For something a button starts. `run` ignores a second press while the first is still going. */
export function useAction<A extends unknown[]>(work: (...args: A) => Promise<unknown>): { run: (...args: A) => Promise<void>; busy: boolean; /** What `problem` says. */ error?: string; problem?: Problem; clear: () => void } {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem>();
  const run = async (...args: A) => {
    if (busy) return;
    setBusy(true); setProblem(undefined);
    try { await work(...args); } catch (e) { setProblem(problemOf(e)); } finally { setBusy(false); }
  };
  return { run, busy, ...(problem ? { problem, error: problem.message } : {}), clear: () => setProblem(undefined) };
}

/** Calls `work` every `ms` for as long as `on` is true. */
export function useRepeat(work: () => void, ms: number, on: boolean): void {
  useEffect(() => {
    if (!on) return;
    const timer = setInterval(work, ms);
    return () => clearInterval(timer);
  }, [work, ms, on]);
}
