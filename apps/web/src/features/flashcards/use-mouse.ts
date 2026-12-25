import { useRef, type ChangeEvent, type MouseEvent } from "react";

/**
 * For the element around some controls and the cards. A control used with the mouse gives the keys back to the cards:
 * otherwise Space would press the same button again instead of turning the card. Reached with the Tab key, it keeps them.
 */
export function useMouse() {
  const used = useRef(false);
  return {
    onMouseDown: (e: MouseEvent) => { used.current = true; if ((e.target as Element).closest("button")) e.preventDefault(); },
    onKeyDown: () => { used.current = false; },
    onChange: (e: ChangeEvent<HTMLElement>) => { if (used.current) e.target.blur(); },
  };
}
