import { createContext, use, useEffect, useEffectEvent, useRef, useState, type ReactNode } from "react";
import { useApi } from "../api-context.tsx";
import { useSettings } from "../settings.tsx";
import { stored, useStored } from "../use-kept.ts";
import { chime } from "./chime.ts";
import { begin, carryOn, halt, isOver, look, studied, toStudyTime, type Clock } from "./clock.ts";

interface Value {
  clock: Clock | null;
  start: (...what: [kind: Clock["kind"], topic: Clock["topic"], minutes?: number]) => void;
  pause: () => void;
  resume: () => void;
  /** Ends it and puts its time in the topic's history. */
  finish: () => void;
  /** Takes it off the screen. */
  clear: () => void;
  /** Goes up each time a history has changed. */
  saves: number;
  /** Why the time couldn't be saved. `retry` tries again. */
  error?: string;
  retry: () => void;
}
const Context = createContext<Value | null>(null);
const KEY = "clock";
const SIGNS = ["pointermove", "pointerdown", "keydown", "wheel", "scroll"] as const;

/** Keeps the one timer or stopwatch going, whatever is on screen. It is stored in the browser, so a refresh doesn't lose it. */
export function ClockProvider({ children }: { children: ReactNode }) {
  const api = useApi(), { stopWhenAway, timerSound } = useSettings().settings;
  const [clock, setClock] = useStored<Clock | null>(KEY, null);
  const [saves, setSaves] = useState(0), [error, setError] = useState<string>(), [turn, setTurn] = useState(0);
  const active = useRef(0);

  useEffect(() => {
    const here = () => { active.current = Date.now(); };
    // Another window has the same clock.
    const elsewhere = (e: StorageEvent) => stored.refresh(KEY, e.key);
    // A page that scrolls inside another one doesn't pass that on, so it is caught on the way down.
    for (const sign of SIGNS) addEventListener(sign, here, { capture: true, passive: true });
    addEventListener("storage", elsewhere);
    return () => { for (const sign of SIGNS) removeEventListener(sign, here, { capture: true }); removeEventListener("storage", elsewhere); };
  }, []);

  const tick = useEffectEvent(() => {
    const next = look(clock!, Date.now(), active.current, stopWhenAway);
    setClock(next);
    if (next.stop === "time-up" && timerSound) chime();
  });
  useEffect(() => {
    if (!clock || clock.stop) return;
    // Each turn is set for when the next second begins, so none is skipped.
    const timer = setTimeout(tick, 1000 - (studied(clock, Date.now()) % 1000));
    return () => clearTimeout(timer);
  }, [clock]);

  const save = useEffectEvent(() => {
    const { id, topic } = clock!, time = toStudyTime(clock!);
    Promise.resolve(time && api.saveStudyTime(topic.id, time)).then(() => {
      setError(undefined);
      // The end of a timer stays on screen until the student has seen it.
      setClock((now) => (now?.id !== id ? now : now.stop === "finished" ? null : { ...now, saved: true }));
      setSaves((n) => n + 1);
    }, (e: Error) => setError(e.message));
  });
  const due = clock && isOver(clock) && !clock.saved ? clock.id : undefined;
  useEffect(() => { if (due) save(); }, [due, turn]);

  const change = (work: (clock: Clock, now: number) => Clock) => setClock((now) => now && work(now, Date.now()));
  return <Context value={{
    clock, saves, ...(error ? { error } : {}),
    start: (kind, topic, minutes) => { setError(undefined); setClock(begin(kind, topic, Date.now(), minutes && minutes * 60_000)); },
    pause: () => change((c, now) => halt(c, "hand", now)),
    resume: () => change(carryOn),
    finish: () => change((c, now) => halt(c, "finished", c.stop ? c.seen : now)),
    clear: () => { setError(undefined); setClock(null); },
    retry: () => setTurn((n) => n + 1),
  }}>{children}</Context>;
}
export function useClock(): Value {
  const value = use(Context);
  if (!value) throw new Error("ClockProvider is missing");
  return value;
}
