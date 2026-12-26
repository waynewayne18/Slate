import { useEffect, useEffectEvent } from "react";

/** Single-key shortcuts for one screen, such as { " ": flip, Enter: next }. They stay quiet behind a dialog, and while the student is typing or on a control that uses the key itself. */
export function useKeys(keys: Record<string, (() => void) | undefined>): void {
  const press = useEffectEvent((e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.defaultPrevented || document.querySelector("dialog:modal")) return;
    const on = e.target instanceof HTMLElement ? e.target : document.body;
    if (on.closest("textarea, select, input:not([type=radio])") || (/^( |Enter)$/.test(e.key) && on.closest("button, a")) || (e.key.startsWith("Arrow") && on.matches("input"))) return;
    const action = keys[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (action) { e.preventDefault(); action(); }
  });
  useEffect(() => {
    addEventListener("keydown", press);
    return () => removeEventListener("keydown", press);
  }, []);
}
