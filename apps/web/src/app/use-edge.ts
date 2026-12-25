import { useEffect, useRef, useState, type PointerEvent } from "react";

/** A mouse that only crosses the edge doesn't bring the sidebar out, and one that slips off it doesn't lose it. */
const OUT_MS = 80, BACK_MS = 300;

/** Whether the sidebar is out, and what makes the mouse bring it out. Fingers use the menu button instead. */
export function useEdge() {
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
