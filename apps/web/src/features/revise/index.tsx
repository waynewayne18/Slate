import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { TUTOR } from "@slate/shared";
import { useApi } from "../../app/api-context.tsx";
import { saveFile } from "../../app/save-file.ts";
import { useAction, useLoad } from "../../app/use-load.ts";
import { usePerry } from "../../app/use-perry.ts";
import { useRewrites } from "../../app/use-rewrites.ts";
import { Await, Button, Notice } from "../../ui/index.tsx";
import { Perry } from "../../ui/perry/index.tsx";
import { sectionsOf } from "../notes/sections.ts";
import { Sheet } from "../notes/sheet.tsx";
import { NotReady } from "../not-ready.tsx";
import type { TabProps } from "../tabs.ts";
import { AskAbout } from "./ask-about.tsx";
import { SectionList, SectionPicker } from "./contents.tsx";
import { Tutor } from "./tutor/tutor.tsx";
import { useConversation } from "./tutor/use-conversation.ts";
import { useColumns } from "./use-columns.ts";
import { useSheets } from "./use-sheets.ts";
import "./revise.css";

/** The notes, set like a printed document, with the tutor beside them. */
export function Revise({ topic, reload }: TabProps) {
  const api = useApi();
  const load = useLoad(() => api.notes(topic.id), topic.id, `${topic.build.done}/${useRewrites(topic.id)[0]}`);
  const download = useAction(async () => saveFile(await api.exportNotes(topic.id)));
  const page = useRef<HTMLDivElement>(null), area = useRef<HTMLDivElement>(null), box = useRef<HTMLTextAreaElement>(null);
  const fitting = useColumns(page);
  const hasTutor = topic.sources.length > 0, columns = hasTutor ? fitting : 1;
  const [open, setOpen] = useState(false), { mood } = usePerry(open);
  const { pickQuote } = useConversation(topic.id);
  // Kept while the tutor writes and the student types, so that the sheets aren't drawn again for each letter.
  const sections = useMemo(() => sectionsOf(topic.outline, load.data ?? []), [topic.outline, load.data]);
  const written = !!load.data?.length;
  const { current, go } = useSheets(area, written);
  const askAbout = (text: string) => { pickQuote(text); setOpen(columns === 1); requestAnimationFrame(() => box.current?.focus({ preventScroll: true })); };

  const contents = { sections, current, onGo: go };
  const tutor = <Tutor topic={topic.id} section={sections[current]} box={box} {...(columns === 1 ? { onClose: () => setOpen(false) } : {})} />;
  return <div ref={page} className="revise" data-columns={columns}>
    {columns === 3 && (written ? <SectionList {...contents} /> : <div />)}
    <div className="revise-notes">
      <header className="page-head"><h1>Revise</h1>{written && <Button icon="download" disabled={download.busy} onClick={download.run}>{download.busy ? "Making the PDF" : "Download as PDF"}</Button>}</header>
      {download.error && <Notice role="alert">{download.error}</Notice>}
      {columns < 3 && (written || (hasTutor && columns === 1)) && <div className="revise-bar">
        {written && <SectionPicker {...contents} />}
        {hasTutor && columns === 1 && <Button onClick={() => setOpen(true)}><Perry mood={mood} size={32} />Ask {TUTOR}</Button>}
      </div>}
      <Await load={load}>{(notes) => notes.length ? <div ref={area} className="revise-sheets">
        {sections.map((section) => <Sheet key={section.id} document={topic.name} section={section} of={sections.length} />)}
        <AskAbout area={area} onAsk={askAbout} />
      </div> : <NotReady topic={topic} reload={reload} what="revision notes" />}</Await>
    </div>
    {columns > 1 ? <aside className="revise-side" aria-label={TUTOR}><div>{tutor}</div></aside> : <Drawer open={open} onClose={() => setOpen(false)}>{tutor}</Drawer>}
  </div>;
}

/** Holds the tutor when there is no room beside the notes. Escape, the back gesture and a click outside close it. */
function Drawer({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => { if (open) dialog.current!.showModal(); else dialog.current!.close(); }, [open]);
  return <dialog ref={dialog} className="revise-drawer" aria-label={TUTOR} onClose={onClose} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>{open && children}</dialog>;
}
