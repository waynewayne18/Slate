import { useState } from "react";
import { useApi } from "../../app/api-context.tsx";
import { useRouter } from "../../app/router.tsx";
import { useAction, useLoad } from "../../app/use-load.ts";
import { Button, Dialog } from "../../ui/index.tsx";
import type { TabProps } from "../tabs.ts";
import { LONGEST_PURPOSE, LONGEST_TOPIC } from "./names.ts";

/** What the student says about the topic, and deleting it. */
export function Manage({ topic, reload }: TabProps) {
  const router = useRouter(), [deleting, setDeleting] = useState(false);
  return <section className="stack">
    <h2>This topic</h2>
    <About topic={topic} reload={reload} />
    <div><Button icon="remove" onClick={() => setDeleting(true)}>Delete this topic</Button></div>
    {deleting && <Delete topic={topic} onDeleted={() => router.go({ screen: "home" })} onClose={() => setDeleting(false)} />}
  </section>;
}

function About({ topic, reload }: TabProps) {
  const api = useApi(), folders = useLoad(api.folders, "folders").data ?? [];
  const saved = { name: topic.name, purpose: topic.purpose ?? "", folder: folders.some((f) => f.id === topic.folder) ? topic.folder! : "" };
  // Only what the student changed, so that nothing is put back that changed somewhere else.
  const [changed, setChanged] = useState<Partial<typeof saved>>({}), shown = { ...saved, ...changed };
  const wanted = { ...shown, name: shown.name.trim(), purpose: shown.purpose.trim() };
  const save = useAction(async () => { await api.changeTopic(topic.id, wanted); reload(); });
  const same = wanted.name === saved.name && wanted.purpose === saved.purpose && wanted.folder === saved.folder;
  const set = (patch: Partial<typeof saved>) => setChanged((before) => ({ ...before, ...patch }));
  return <form className="material-about" onSubmit={(e) => { e.preventDefault(); void save.run(); }}>
    <label className="labelled">Name<input className="field" dir="auto" autoComplete="off" maxLength={LONGEST_TOPIC} value={shown.name} onChange={(e) => set({ name: e.target.value })} /></label>
    <label className="labelled">What the material is for
      <input className="field" dir="auto" autoComplete="off" maxLength={LONGEST_PURPOSE} aria-describedby="material-purpose" value={shown.purpose} onChange={(e) => set({ purpose: e.target.value })} />
      <span id="material-purpose" className="soft small">Optional. Your AI goes by this in everything it writes from now on.</span>
    </label>
    {folders.length > 0 && <label className="labelled">Folder<select className="field" value={shown.folder} onChange={(e) => set({ folder: e.target.value })}><option value="">None</option>{folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></label>}
    {save.error && <p role="alert">{save.error}</p>}
    <div><Button type="submit" disabled={!wanted.name || same} aria-disabled={save.busy}>Save</Button></div>
  </form>;
}

function Delete({ topic, onDeleted, onClose }: { topic: TabProps["topic"]; onDeleted: () => void; onClose: () => void }) {
  const api = useApi(), remove = useAction(async () => { await api.removeTopic(topic.id); onDeleted(); });
  return <Dialog title={<>Delete <bdi>{topic.name}</bdi>?</>} onClose={onClose}>{(close) => <>
    <p>Its material, questions, flashcards, notes, marks and chat move to the trash folder inside Slate's data folder. To get them back you would have to move them out of there yourself.</p>
    {remove.error && <p role="alert">{remove.error}</p>}
    {/* The first button gets the focus when this opens, so that is the harmless one. */}
    <div className="row"><Button onClick={close}>Keep it</Button><Button look="primary" aria-disabled={remove.busy} onClick={remove.run}>Delete it</Button></div>
  </>}</Dialog>;
}
