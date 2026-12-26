import { useRef, type ChangeEvent, type MouseEvent } from "react";

/**
 * For the element around some controls and the cards. A control used with the mouse gives the keys back to the cards:
 * otherwise Space would press the same button again instead of turning the card. Reached with the Tab key, it keeps them. A dialog that was opened from here isn't part of this.
 */
export function useMouse() {
  const used = useRef(false), inDialog = (e: { target: EventTarget }) => (e.target as Element).closest("dialog") !== null;
  return {
    onMouseDown: (e: MouseEvent) => { if (inDialog(e)) return; used.current = true; if ((e.target as Element).closest("button")) e.preventDefault(); },
    onKeyDown: () => { used.current = false; },
    onChange: (e: ChangeEvent<HTMLElement>) => { if (used.current && !inDialog(e)) e.target.blur(); },
  };
}
