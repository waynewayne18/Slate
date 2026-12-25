import { useRef, useState } from "react";
import { useApi } from "../../app/api-context.tsx";
import { useRouter } from "../../app/router.tsx";
import { useAction } from "../../app/use-load.ts";
import { Button } from "../../ui/index.tsx";
import type { TabProps } from "../tabs.ts";
import { LONGEST_TOPIC } from "./names.ts";

export function Manage({ topic, reload }: TabProps) {
  const api = useApi(), router = useRouter();
  const [name, setName] = useState(topic.name), wanted = name.trim();
  const rename = useAction(async () => { await api.renameTopic(topic.id, wanted); setName(wanted); reload(); });
  const dialog = useRef<HTMLDialogElement>(null);
  const remove = useAction(async () => { await api.removeTopic(topic.id); router.go({ screen: "home" }); });
  return <section className="stack">
    <h2>This topic</h2>
    <form className="material-name" onSubmit={(e) => { e.preventDefault(); void rename.run(); }}>
      <label className="labelled">Name<input className="field" dir="auto" autoComplete="off" maxLength={LONGEST_TOPIC} value={name} onChange={(e) => setName(e.target.value)} /></label>
      <Button type="submit" disabled={!wanted || wanted === topic.name} aria-disabled={rename.busy}>Rename it</Button>
    </form>
    {rename.error && <p role="alert">{rename.error}</p>}
    <div><Button icon="remove" onClick={() => { remove.clear(); dialog.current!.showModal(); }}>Delete this topic</Button></div>
    <dialog ref={dialog} className="material-delete" aria-labelledby="material-delete">
      <h2 id="material-delete">Delete <bdi>{topic.name}</bdi>?</h2>
      <p>Its material, questions, flashcards, notes, marks and chat move to the trash folder inside Slate's data folder. To get them back you would have to move them out of there yourself.</p>
      {remove.error && <p role="alert">{remove.error}</p>}
      {/* The first button gets the focus when this opens, so that is the harmless one. */}
      <div className="row"><Button onClick={() => dialog.current!.close()}>Keep it</Button><Button look="primary" aria-disabled={remove.busy} onClick={remove.run}>Delete it</Button></div>
    </dialog>
  </section>;
}
