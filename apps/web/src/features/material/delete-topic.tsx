import type { Topic } from "@snow/shared";
import { useApi } from "../../app/api-context.tsx";
import { useClock } from "../../app/clock/provider.tsx";
import { useAction } from "../../app/use-load.ts";
import { Button, Dialog } from "../../ui/index.tsx";

/** Asks before it deletes a topic. */
export function DeleteTopic({ topic: { id, name }, onDeleted, onClose }: { topic: Pick<Topic, "id" | "name">; onDeleted: () => void; onClose: () => void }) {
  const api = useApi(), { clock, clear } = useClock();
  const remove = useAction(async () => {
    await api.removeTopic(id);
    // A clock that is on for it would have nowhere to keep its time.
    if (clock?.topic.id === id) clear();
    onDeleted();
  });
  return <Dialog title={<>Delete <bdi>{name}</bdi>?</>} onClose={onClose}>{(close) => <>
    <p>Its material, questions, flashcards, notes, marks, study time and chat move to the trash folder inside Snow Study's data folder. To get them back you would have to move them out of there yourself.</p>
    {remove.error && <p role="alert">{remove.error}</p>}
    {/* The first button gets the focus when this opens, so that is the harmless one. */}
    <div className="row"><Button onClick={close}>Keep it</Button><Button look="primary" aria-disabled={remove.busy} onClick={remove.run}>Delete it</Button></div>
  </>}</Dialog>;
}
