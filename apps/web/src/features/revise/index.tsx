import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { TUTOR } from "@snow/shared";
import { useApi } from "../../app/api-context.tsx";
import { saveFile } from "../../app/save-file.ts";
import { useStored } from "../../app/use-kept.ts";
import { useAction, useLoad } from "../../app/use-load.ts";
import { usePerry } from "../../app/use-perry.ts";
import { useRewrites } from "../../app/use-rewrites.ts";
import { Await, Button, Notice } from "../../ui/index.tsx";
import { Perry } from "../../ui/perry/index.tsx";
import { sectionsOf } from "../notes/sections.ts";
import { Sheet } from "../notes/sheet.tsx";
import { NotReady } from "../not-ready.tsx";
import { useRewrite } from "../rewriting/use-rewrite.ts";
import type { TabProps } from "../tabs.ts";
import { AskAbout } from "./ask-about.tsx";
import { SectionList, SectionPicker } from "./contents.tsx";
import { Tutor } from "./tutor/tutor.tsx";
import { useConversation } from "./tutor/use-conversation.ts";
import { useColumns } from "./use-columns.ts";
import { useSheets } from "./use-sheets.ts";
import { NotesNews, WriteAgain } from "./write-again.tsx";
import "./revise.css";

/** The notes, set like a printed document, with the tutor in a bar beside them that can be put away. */
export function Revise({ topic, reload }: TabProps) {
  const api = useApi();
  const load = useLoad(() => api.notes(topic.id), topic.id, `${topic.build.done}/${useRewrites(topic.id)[0]}`);
  const download = useAction(async () => saveFile(await api.exportNotes(topic.id)));
  const rewriting = useRewrite(topic, reload);
  const page = useRef<HTMLDivElement>(null), area = useRef<HTMLDivElement>(null), box = useRef<HTMLTextAreaElement>(null), opener = useRef<HTMLButtonElement>(null);
  const fitting = useColumns(page);
  const hasTutor = topic.sources.length > 0, columns = hasTutor ? fitting : 1;
  // Beside the notes it stays as the student left it. Where it lies over them, it only opens when asked for.
  const [beside, setBeside] = useStored("revise/tutor", true), [over, setOver] = useState(false), wide = columns > 1;
  const open = hasTutor && (wide ? beside : over), setOpen = wide ? setBeside : setOver, { mood } = usePerry(open);
  const typeHere = () => requestAnimationFrame(() => box.current?.focus({ preventScroll: true }));
  const close = () => { setOpen(false); requestAnimationFrame(() => opener.current?.focus({ preventScroll: true })); };
  const { pickQuote } = useConversation(topic.id);
  // Kept while the tutor writes and the student types, so that the sheets aren't drawn again for each letter.
  const sections = useMemo(() => sectionsOf(topic.outline, load.data ?? []), [topic.outline, load.data]);
  const written = !!load.data?.length;
  const { current, go } = useSheets(area, written);
  const askAbout = (text: string) => { pickQuote(text); setOpen(true); typeHere(); };

  const contents = { sections, current, onGo: go };
  const tutor = <Tutor topic={topic.id} section={sections[current]} box={box} onClose={close} />;
  const ask = hasTutor && !(wide && open) && <button ref={opener} type="button" className="btn revise-opener" aria-expanded={open} onClick={() => { setOpen(true); if (wide) typeHere(); }}><Perry mood={mood} size={32} />Ask {TUTOR}</button>;
  return <div ref={page} className={wide && !open ? "revise alone" : "revise"} data-columns={columns}>
    {columns === 3 && (written ? <SectionList {...contents} /> : <div />)}
    <div className="revise-notes">
      <header className="page-head"><h1>Revise</h1>{written && <div className="row"><WriteAgain topic={topic} rewriting={rewriting} /><Button icon="download" disabled={download.busy} onClick={download.run}>{download.busy ? "Making the PDF" : "Download as PDF"}</Button></div>}</header>
      <NotesNews topic={topic} notes={load.data ?? []} rewriting={rewriting} />
      {download.error && <Notice role="alert">{download.error}</Notice>}
      {columns < 3 && (written || ask) && <div className="revise-bar">
        {written && <SectionPicker {...contents} />}
        {ask}
      </div>}
      <Await load={load}>{(notes) => notes.length ? <div ref={area} className="revise-sheets">
        {sections.map((section) => <Sheet key={section.id} document={topic.name} section={section} of={sections.length} />)}
        <AskAbout area={area} onAsk={askAbout} />
      </div> : <NotReady topic={topic} reload={reload} what="revision notes" />}</Await>
    </div>
    {columns === 3 && ask}
    {wide ? open && <aside className="revise-side" aria-label={TUTOR}><div>{tutor}</div></aside> : <Drawer open={open} onClose={() => setOver(false)}>{tutor}</Drawer>}
  </div>;
}

/** Holds the tutor when there is no room beside the notes. Escape, the back gesture and a click outside close it. */
function Drawer({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => { if (open) dialog.current!.showModal(); else dialog.current!.close(); }, [open]);
  return <dialog ref={dialog} className="revise-drawer" aria-label={TUTOR} onClose={onClose} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>{open && children}</dialog>;
}
