import { useEffect, useEffectEvent, useRef, useState, type FocusEvent, type PointerEvent, type RefObject } from "react";

/** A mouse that only crosses the edge doesn't bring the bar out, and one that slips off it doesn't lose it. */
const OUT_MS = 80, BACK_MS = 300;

/** A bar at one side of the window that stays out of sight until it is needed. */
export interface Edge {
  open: boolean;
  change: (open: boolean, after?: number) => void;
  /** What makes the mouse bring it out, for the strip along the edge. Fingers and keys use a button instead. */
  edge: { onPointerEnter: (e: PointerEvent) => void; onPointerLeave: (e: PointerEvent) => void };
}

export function useEdge(): Edge {
  const [open, setOpen] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const change = (next: boolean, after = 0) => {
    clearTimeout(timer.current);
    if (after) timer.current = window.setTimeout(setOpen, after, next); else setOpen(next);
  };
  const mouse = (next: boolean, after: number) => (e: PointerEvent) => { if (e.pointerType === "mouse") change(next, after); };
  return { open, change, edge: { onPointerEnter: mouse(true, OUT_MS), onPointerLeave: mouse(false, BACK_MS) } };
}

/** What the mouse may rest on at the side of the window without wanting the bar. */
const CONTROLS = "a, button, input, select, textarea, label";

/**
 * Lets the mouse bring out a bar on the right from anywhere over its `strip`, and puts it away once the mouse has been over the bar and left it.
 * It follows the mouse in the whole window, because the page's scrollbar lies there too and an element never hears of a mouse that is over it.
 */
export function useRightSide({ open, change }: Edge, strip: RefObject<HTMLElement | null>, bar: RefObject<HTMLElement | null>) {
  const over = useRef(false);
  const turn = (next: boolean) => {
    if (next === over.current) return;
    over.current = next;
    change(next, next ? OUT_MS : BACK_MS);
  };
  const move = useEffectEvent((e: globalThis.PointerEvent) => {
    const on = e.target as Element;
    // A pressed button is a drag, as of the scrollbar.
    if (e.pointerType !== "mouse" || e.buttons || on.closest("dialog")) return;
    if (open) turn(e.clientX >= document.documentElement.clientWidth - bar.current!.offsetWidth);
    else turn(e.clientX >= strip.current!.getBoundingClientRect().left && !on.closest(CONTROLS));
  });
  const leave = useEffectEvent(() => turn(false));
  useEffect(() => {
    const page = document.documentElement;
    addEventListener("pointermove", move); page.addEventListener("pointerleave", leave);
    return () => { removeEventListener("pointermove", move); page.removeEventListener("pointerleave", leave); };
  }, []);
}

/** Puts an open bar away again: with Escape, by pressing somewhere else, or when the focus moves on. Give the bar what this returns. */
export function useAway({ open, change }: Edge, bar: RefObject<HTMLElement | null>, opener: RefObject<HTMLElement | null>, busy: (bar: HTMLElement) => boolean = () => false) {
  const press = useEffectEvent((e: KeyboardEvent) => {
    if (e.key !== "Escape" || e.defaultPrevented || busy(bar.current!)) return;
    if (bar.current!.contains(document.activeElement)) opener.current?.focus();
    change(false);
  });
  const touch = useEffectEvent((e: globalThis.PointerEvent) => { if (!bar.current!.contains(e.target as Node)) change(false); });
  useEffect(() => {
    if (!open) return;
    addEventListener("keydown", press); addEventListener("pointerdown", touch);
    return () => { removeEventListener("keydown", press); removeEventListener("pointerdown", touch); };
  }, [open]);
  return { onBlur: (e: FocusEvent) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) change(false); } };
}
