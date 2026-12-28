import { useRef, useState } from "react";
import { CONTACT } from "@snow/shared";
import { Button, Dialog, Icon } from "../ui/index.tsx";

/** How to reach the developer. Not every computer has a program for email, so the address can be copied too. */
export function Contact({ className = "btn quiet" }: { className?: string }) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className={className} aria-label="Contact" title="Contact the developer" onClick={() => setOpen(true)}><Icon name="mail" /><span className="top-bar-word">Contact</span></button>
    {open && <Dialog title="Contact the developer" onClose={() => setOpen(false)}>{(close) => <Address close={close} />}</Dialog>}
  </>;
}

function Address({ close }: { close: () => void }) {
  const [said, setSaid] = useState(""), field = useRef<HTMLInputElement>(null);
  const copy = async () => {
    // Selected as well, for a browser that doesn't let a page copy.
    field.current!.select();
    try { await navigator.clipboard.writeText(CONTACT); setSaid("Address copied."); } catch { setSaid("Your browser didn't let Snow Study copy it. The address is selected so copy it yourself."); }
  };
  return <>
    <p>What works well, what doesn't and what is missing? Honest feedback helps most.</p>
    <label className="labelled">Email address<input ref={field} className="field" readOnly value={CONTACT} onFocus={(e) => e.target.select()} /></label>
    <div className="row"><a className="btn primary" href={`mailto:${CONTACT}?subject=${encodeURIComponent("Snow Study feedback")}`}>Write an email</a><Button onClick={copy}>Copy address</Button><Button onClick={close}>Close</Button></div>
    <p className="small" role="status">{said}</p>
  </>;
}
