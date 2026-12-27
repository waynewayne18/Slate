import { useState } from "react";
import type { Folder } from "@slate/shared";
import { useApi } from "../../app/api-context.tsx";
import { formatCount } from "../../app/format.ts";
import { useAction } from "../../app/use-load.ts";
import { Button, Dialog, Icon } from "../../ui/index.tsx";

const LONGEST_FOLDER = 60;

/** A folder's name, which opens and closes it. */
export function FolderHead({ folder: { name }, count, open, onToggle, onEdit }: { folder: Folder; count: number; open: boolean; onToggle: () => void; onEdit: () => void }) {
  return <header className="home-folder-head">
    <h3><button type="button" aria-expanded={open} onClick={onToggle}><Icon name={open ? "down" : "right"} /><Icon name="folder" /><bdi>{name}</bdi></button></h3>
    <span className="soft small">{formatCount(count, "topic")}</span>
    <Button look="quiet" icon="edit" aria-label={`Change the folder ${name}`} onClick={onEdit} />
  </header>;
}

export function NewFolder({ onDone }: { onDone: () => void }) {
  const api = useApi();
  return <NameFolder title="New folder" action="Make it" onName={(name) => api.createFolder(name)} onDone={onDone} />;
}

export function EditFolder({ folder: { id, name }, onDone }: { folder: Folder; onDone: () => void }) {
  const api = useApi(), remove = useAction(async (close: () => void) => { await api.removeFolder(id); close(); });
  return <NameFolder title="Change this folder" name={name} action="Rename it" onName={(next) => api.renameFolder(id, next)} onDone={onDone}>{(close) => <>
    <p className="soft small">Deleting the folder keeps the topics in it.</p>
    {remove.error && <p role="alert">{remove.error}</p>}
    <div><Button icon="remove" aria-disabled={remove.busy} onClick={() => remove.run(close)}>Delete the folder</Button></div>
  </>}</NameFolder>;
}

interface NameProps { title: string; name?: string; action: string; onName: (name: string) => Promise<unknown>; /** Called when the dialog has gone, whether anything changed or not. */ onDone: () => void; children?: (close: () => void) => React.ReactNode }
function NameFolder({ title, name: before = "", action, onName, onDone, children }: NameProps) {
  const [name, setName] = useState(before), wanted = name.trim();
  const save = useAction(async (close: () => void) => { await onName(wanted); close(); });
  return <Dialog title={title} onClose={onDone}>{(close) => <>
    <form className="stack" onSubmit={(e) => { e.preventDefault(); void save.run(close); }}>
      <label className="labelled">Name<input className="field" dir="auto" autoComplete="off" maxLength={LONGEST_FOLDER} value={name} onChange={(e) => setName(e.target.value)} /></label>
      {save.error && <p role="alert">{save.error}</p>}
      <div className="row"><Button type="submit" look="primary" disabled={!wanted || wanted === before} aria-disabled={save.busy}>{action}</Button><Button onClick={close}>Cancel</Button></div>
    </form>
    {children?.(close)}
  </>}</Dialog>;
}
