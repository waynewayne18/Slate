import { useRef, useState } from "react";
import { RELEASES_PAGE } from "@slate/shared";
import { Button, Dialog, Icon } from "../../ui/index.tsx";
import { OutsideLink } from "../../ui/outside-link.tsx";

/** Gives the link to the page where friends can download Slate. */
export function ShareSlate() {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className="btn quiet" aria-label="Share Slate" title="Share Slate" onClick={() => setOpen(true)}><Icon name="share" /><span className="top-bar-word">Share</span></button>
    {open && <Dialog title="Share Slate" onClose={() => setOpen(false)}>{(close) => <Share close={close} />}</Dialog>}
  </>;
}

function Share({ close }: { close: () => void }) {
  const [said, setSaid] = useState(""), field = useRef<HTMLInputElement>(null);
  const copy = async () => {
    // Selected as well, for a browser that doesn't let a page copy.
    field.current!.select();
    try { await navigator.clipboard.writeText(RELEASES_PAGE); setSaid("Link copied. Paste it into a message."); } catch { setSaid("Your browser didn't let Slate copy it. The link is selected, so copy it yourself."); }
  };
  // It ends in an error when the person changes their mind, and then there is nothing to say.
  const send = () => { navigator.share({ title: "Slate", url: RELEASES_PAGE }).catch(() => undefined); };
  return <>
    <p>Friends can download Slate for Mac, Windows or Linux from this page. They get the app only: your topics and answers stay on this computer.</p>
    <label className="labelled">Link<input ref={field} className="field" readOnly value={RELEASES_PAGE} onFocus={(e) => e.target.select()} /></label>
    <div className="row"><Button look="primary" onClick={copy}>Copy link</Button>{"share" in navigator && <Button onClick={send}>Send it</Button>}<Button onClick={close}>Close</Button></div>
    <p className="small" role="status">{said || <OutsideLink href={RELEASES_PAGE}>See the page</OutsideLink>}</p>
  </>;
}
