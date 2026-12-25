import { useCallback, useEffect, useState } from "react";

export interface Loaded<T> { data?: T; error?: string; reload: () => void; set: (data: T) => void }

/** Loads on mount and whenever `key` changes. A new `version` loads again but leaves the old data on screen until it arrives. */
export function useLoad<T>(load: () => Promise<T>, key: string, version: unknown = 0): Loaded<T> {
  const [state, setState] = useState<{ key: string; data?: T; error?: string }>({ key });
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    let live = true;
    load().then((data) => live && setState({ key, data }), (e: Error) => live && setState((s) => s.key === key && s.data !== undefined ? s : { key, error: e.message }));
    return () => { live = false; };
  }, [key, version, turn]);
  const { data, error } = state.key === key ? state : { data: undefined, error: undefined };
  return { ...(data === undefined ? {} : { data }), ...(error === undefined ? {} : { error }), reload: useCallback(() => setTurn((n) => n + 1), []), set: (next) => setState({ key, data: next }) };
}

/** For something a button starts. `run` ignores a second press while the first is still going. */
export function useAction<A extends unknown[]>(work: (...args: A) => Promise<unknown>): { run: (...args: A) => Promise<void>; busy: boolean; error?: string; clear: () => void } {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const run = async (...args: A) => {
    if (busy) return;
    setBusy(true); setError(undefined);
    try { await work(...args); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  return { run, busy, ...(error === undefined ? {} : { error }), clear: () => setError(undefined) };
}
