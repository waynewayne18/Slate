import { useCallback, useSyncExternalStore } from "react";

export type Change<T> = (next: T | ((before: T) => T)) => void;
/** From when Snow Study was called Slate. With another one, everybody would lose what is kept here. */
const PREFIX = "slate/";
const values = new Map<string, unknown>(), listeners = new Set<() => void>();
const subscribe = (changed: () => void) => { listeners.add(changed); return () => { listeners.delete(changed); }; };
const read = <T>(key: string, initial: T) => (values.has(key) ? values.get(key) as T : initial);
const write = (key: string, value: unknown) => { values.set(key, value); listeners.forEach((changed) => changed()); };
const after = <T>(before: T, next: T | ((before: T) => T)) => (typeof next === "function" ? (next as (before: T) => T)(before) : next);

/**
 * State that outlives its screen, until the page closes. A student who changes tab and comes back finds it as it was,
 * and work that ends while they are away can still put its result here. `initial` is a value from outside the component, the same one each time.
 */
export function useKept<T>(key: string, initial: T): [T, Change<T>] {
  const value = useSyncExternalStore(subscribe, () => read(key, initial));
  return [value, useCallback((next) => write(key, after(read(key, initial), next)), [key, initial])];
}

/** The same for plain data, and it is still there the next time Snow Study opens: what a student has typed or flagged but not sent. */
export function useStored<T>(key: string, initial: T): [T, Change<T>] {
  const value = useSyncExternalStore(subscribe, () => stored.get(key, initial));
  return [value, useCallback((next) => stored.set(key, after(stored.get(key, initial), next), initial), [key, initial])];
}

export const stored = {
  get<T>(key: string, initial: T): T {
    if (!values.has(key)) {
      const saved = inBrowser((storage) => storage.getItem(PREFIX + key));
      if (saved) values.set(key, JSON.parse(saved));
    }
    return read(key, initial);
  },
  /** Setting it back to `initial` removes it, so nothing builds up. */
  set<T>(key: string, value: T, initial: T): void {
    inBrowser((storage) => value === initial ? storage.removeItem(PREFIX + key) : storage.setItem(PREFIX + key, JSON.stringify(value)));
    write(key, value);
  },
  /** Reads it again after another window has written it. `changed` is what that window's message named. */
  refresh(key: string, changed: string | null): void {
    if (changed !== PREFIX + key) return;
    values.delete(key);
    listeners.forEach((told) => told());
  },
};

/** Some places block storage, such as a preview inside another page. Then it lasts as long as the page does. */
function inBrowser<T>(work: (storage: Storage) => T): T | undefined {
  try { return work(localStorage); } catch { return undefined; }
}
