import { useEffect } from "react";

/** Names the browser's tab, the most particular part first. */
export function useTitle(...parts: (string | undefined)[]): void {
  const title = [...parts, "Slate"].filter(Boolean).join(" - ");
  useEffect(() => { document.title = title; }, [title]);
}
