import { Button, Dialog } from "../../ui/index.tsx";
import type { PaperItem } from "./navigator.tsx";
import { blanks, toComeBackTo } from "./words.ts";

/** A last look before the paper goes: what is blank or flagged, and that it can't be undone. */
export function HandInCheck({ items, onGo, onHandIn, onClose }: { items: readonly PaperItem[]; onGo: (number: number) => void; onHandIn: () => void; onClose: () => void }) {
  const blank = items.filter((item) => !item.answered).map((item) => item.number), flagged = items.filter((item) => item.flagged).map((item) => item.number);
  const unfinished = blank[0] ?? flagged[0], back = toComeBackTo(flagged);
  // The focus isn't on a button, because an Enter key that is held down would go on to hand it in.
  return <Dialog title="Hand in the test?" focusTitle onClose={onClose}>{(close) => <>
    <p>{blanks(blank, items.length)}{back && ` ${back}`}</p>
    <p className="soft">You can't change your answers once they are being marked.</p>
    <div className="row">
      {/* Closed first, because until then nothing behind it can take the focus. */}
      {unfinished ? <Button look="primary" onClick={() => { close(); onGo(unfinished); }}>Go to question {unfinished}</Button> : <Button look="primary" onClick={onHandIn}>Hand it in</Button>}
      {unfinished ? <Button onClick={onHandIn}>Hand it in as it is</Button> : <Button onClick={close}>Keep working</Button>}
    </div>
  </>}</Dialog>;
}
