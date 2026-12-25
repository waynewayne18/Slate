import { useEffect, useState, type RefObject } from "react";
import { Button } from "../../ui/index.tsx";

const SETTLED_MS = 200;
/** Room for the button, so it stays in the window when the selection ends at an edge. */
const BUTTON = { width: 190, height: 56 };
interface Offer { text: string; top: number; left: number }

/** A button under text selected inside `area`, which asks the tutor about it. */
export function AskAbout({ area, onAsk }: { area: RefObject<HTMLElement | null>; onAsk: (text: string) => void }) {
  const [offer, setOffer] = useState<Offer>();
  useEffect(() => {
    let timer = 0, pressed = false;
    const look = () => setOffer(area.current ? offerFor(area.current) : undefined);
    // On a phone the handles move the selection without any press or release, so this waits until it stops changing.
    const changed = () => { clearTimeout(timer); if (getSelection()?.isCollapsed) setOffer(undefined); else if (!pressed) timer = window.setTimeout(look, SETTLED_MS); };
    const down = () => { pressed = true; };
    const up = () => { pressed = false; changed(); };
    document.addEventListener("selectionchange", changed);
    addEventListener("pointerdown", down); addEventListener("pointerup", up); addEventListener("pointercancel", up);
    return () => { clearTimeout(timer); document.removeEventListener("selectionchange", changed); removeEventListener("pointerdown", down); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); };
  }, [area]);
  if (!offer) return null;
  return <Button look="primary" icon="chat" className="revise-ask" style={{ top: offer.top, left: offer.left }} onMouseDown={(e) => e.preventDefault()} onClick={() => { onAsk(offer.text); getSelection()?.removeAllRanges(); setOffer(undefined); }}>Ask about this</Button>;
}

function offerFor(area: HTMLElement): Offer | undefined {
  const selection = getSelection(), text = selection?.toString().trim();
  if (!selection?.rangeCount || !text) return undefined;
  const range = selection.getRangeAt(0), last = [...range.getClientRects()].at(-1);
  if (!last || !area.contains(range.commonAncestorContainer)) return undefined;
  const box = area.getBoundingClientRect();
  return { text, top: Math.min(last.bottom + 8, innerHeight - BUTTON.height) - box.top, left: Math.max(0, Math.min(last.right - box.left, box.width - BUTTON.width)) };
}
