import { useEffect, useState, type RefObject } from "react";
import { lastAbove } from "./sections.ts";

const topOf = (element: Element) => element.getBoundingClientRect().top;
const sheetsIn = (area: HTMLElement | null) => [...(area?.querySelectorAll<HTMLElement>(".revise-sheet") ?? [])];

/**
 * Which sheet inside `area` is being read, and a way to go to another.
 * It also keeps the reader's place: when a section arrives above, or the page changes width, the paragraph being read stays where it is.
 */
export function useSheets(area: RefObject<HTMLElement | null>, ready: boolean): { current: number; go: (index: number) => void } {
  const [current, setCurrent] = useState(0);
  useEffect(() => {
    const element = area.current;
    if (!element) return;
    let reading: { part: Element; top: number } | undefined, layout = "";
    const look = () => {
      // A scroll event can come between a change of layout and the observer below, so the change is always dealt with first.
      const now = [element.clientWidth, element.clientHeight, document.body.clientHeight].join();
      if (now !== layout && reading?.part.isConnected) scrollBy(0, topOf(reading.part) - reading.top);
      layout = now;
      // A third of the way down the window is about where people read.
      const line = innerHeight / 3, all = sheetsIn(element), index = lastAbove(all.map(topOf), line), sheet = all[index];
      if (!sheet) return;
      const parts = [sheet, ...sheet.querySelectorAll(".revise-body > *")], part = parts[lastAbove(parts.map(topOf), line)]!;
      reading = { part, top: topOf(part) };
      setCurrent(index);
    };
    const observer = new ResizeObserver(look);
    observer.observe(element);
    observer.observe(document.body);
    addEventListener("scroll", look, { passive: true });
    return () => { observer.disconnect(); removeEventListener("scroll", look); };
  }, [area, ready]);
  return { current, go: (index) => { const sheet = sheetsIn(area.current)[index]; sheet?.scrollIntoView(); sheet?.focus({ preventScroll: true }); } };
}
