import { useEffect, useRef } from "react";
import { Button } from "../../ui/index.tsx";
import type { PaperItem } from "./navigator.tsx";
import { blanks, toComeBackTo } from "./words.ts";

/** A last look before the paper goes: what is blank or flagged, and that it can't be undone. */
export function HandInCheck({ items, onGo, onHandIn, onClose }: { items: readonly PaperItem[]; onGo: (number: number) => void; onHandIn: () => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null), heading = useRef<HTMLHeadingElement>(null);
  // Not on a button, because an Enter key that is held down would go on to hand it in.
  useEffect(() => { dialog.current?.showModal(); heading.current?.focus(); }, []);
  const blank = items.filter((item) => !item.answered).map((item) => item.number), flagged = items.filter((item) => item.flagged).map((item) => item.number);
  const unfinished = blank[0] ?? flagged[0], back = toComeBackTo(flagged);
  // Closed the browser's own way, which gives the focus back and tells `onClose`. Until then nothing behind it can take the focus.
  const close = () => dialog.current?.close();
  const go = (number: number) => { close(); onGo(number); };
  return <dialog ref={dialog} className="test-check notched" aria-labelledby="test-check" onClose={onClose}>
    <h2 id="test-check" ref={heading} tabIndex={-1}>Hand in the test?</h2>
    <p>{blanks(blank, items.length)}{back && ` ${back}`}</p>
    <p className="soft">You can't change your answers once they are being marked.</p>
    <div className="row">
      {unfinished ? <Button look="primary" onClick={() => go(unfinished)}>Go to question {unfinished}</Button> : <Button look="primary" onClick={onHandIn}>Hand it in</Button>}
      {unfinished ? <Button onClick={onHandIn}>Hand it in as it is</Button> : <Button onClick={close}>Keep working</Button>}
    </div>
  </dialog>;
}
