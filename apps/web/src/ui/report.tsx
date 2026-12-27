import { useState } from "react";
import { reportPage } from "@snow/shared";
import { Button, Dialog, Icon } from "./index.tsx";

/** Tells the people who make Snow Study about something harmful or offensive that an AI wrote. The student sees what will be sent, and sends it on GitHub. */
export function Report({ what, text }: { what: string; text: string }) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" className="report" onClick={() => setOpen(true)}>Report it</button>
    {open && <Dialog title="Report what the AI wrote" onClose={() => setOpen(false)}>{(close) => <>
      <p>Is it harmful, offensive or dangerous? Tell the people who make Snow Study, so they can do something about it.</p>
      {text && <blockquote className="report-text" dir="auto">{text}</blockquote>}
      <p className="soft small">This opens a form on GitHub, which needs a free account. Anyone can read what is sent there, so take out anything private first. If something is only wrong or too hard, a thumbs down is enough.</p>
      <div className="row"><a className="btn primary" href={reportPage(what, text)} target="_blank" rel="noreferrer" onClick={close}><Icon name="next" />Open the form</a><Button onClick={close}>Close</Button></div>
    </>}</Dialog>}
  </>;
}
