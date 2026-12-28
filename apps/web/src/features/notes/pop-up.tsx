import { useEffect, useMemo, useRef, useState } from "react";
import type { TopicDetail } from "@snow/shared";
import { useApi } from "../../app/api-context.tsx";
import { useLoad } from "../../app/use-load.ts";
import { useRewrites } from "../../app/use-rewrites.ts";
import { Await, Button } from "../../ui/index.tsx";
import { sectionsOf } from "./sections.ts";
import { Sheet } from "./sheet.tsx";
import "./pop-up.css";

interface NotesProps { topic: TopicDetail; /** The notes open at the section that explains it. */ concept?: string | undefined }

/** Shows the revision notes over the page, so that a student can look something up and carry on where they were. */
export function OpenNotes(props: NotesProps) {
  const [open, setOpen] = useState(false);
  return <>
    <Button icon="revise" onClick={() => setOpen(true)}>Open revision notes</Button>
    {open && <NotesPopUp {...props} onClose={() => setOpen(false)} />}
  </>;
}

function NotesPopUp({ topic, concept, onClose }: NotesProps & { onClose: () => void }) {
  const api = useApi(), load = useLoad(() => api.notes(topic.id), topic.id, `${topic.build.done}/${useRewrites(topic.id)[0]}`);
  const dialog = useRef<HTMLDialogElement>(null), pages = useRef<HTMLDivElement>(null);
  const sections = useMemo(() => sectionsOf(topic.outline, load.data ?? []), [topic.outline, load.data]);
  const at = topic.outline.categories.findIndex((c) => c.concepts.some((x) => x.id === concept)), ready = !!load.data;
  useEffect(() => { dialog.current!.showModal(); }, []);
  useEffect(() => { if (!ready || at < 0) return;
    // Notes from before 1.11 have no part of its own for each concept, so those open at the section.
    const own = [...pages.current?.querySelectorAll<HTMLElement>("[data-concept]") ?? []].find((part) => part.dataset.concept === concept);
    (own ?? (at > 0 ? pages.current?.children[at] : undefined))?.scrollIntoView();
  }, [ready, at, concept]);
  return <dialog ref={dialog} className="notes-pop-up" aria-labelledby="notes-pop-up-name" onClose={onClose} onClick={(e) => { if (e.target === e.currentTarget) dialog.current!.close(); }}>
    <header className="notes-pop-up-head"><h2 id="notes-pop-up-name">Revision notes</h2><Button look="quiet" icon="close" onClick={() => dialog.current!.close()}>Close</Button></header>
    <div className="notes-pop-up-pages" tabIndex={0} role="region" aria-label="Notes">
      <Await load={load}>{(notes) => notes.length
        ? <div ref={pages}>{sections.map((section) => <Sheet key={section.id} document={topic.name} section={section} of={sections.length} />)}</div>
        : <p className="soft">The notes for this topic aren't written yet.</p>}</Await>
    </div>
  </dialog>;
}
