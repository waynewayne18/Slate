import { useEffect, useEffectEvent, useRef, useState } from "react";
import { AnnotationEditorType, AnnotationMode, getDocument, GlobalWorkerOptions } from "pdfjs-dist";
import { EventBus, FindState, LinkTarget, PDFFindController, PDFLinkService, PDFViewer } from "pdfjs-dist/web/pdf_viewer.mjs";
import { Button, Loading, Notice } from "../../../ui/index.tsx";
import "./pdf.css";

// pdf-parts.ts puts what the library fetches by name under /pdf/.
GlobalWorkerOptions.workerSrc = "/pdf/build/pdf.worker.min.mjs";
const parts = {
  cMapUrl: "/pdf/cmaps/", standardFontDataUrl: "/pdf/standard_fonts/", iccUrl: "/pdf/iccs/", wasmUrl: "/pdf/wasm/",
  // The page may not run WebAssembly. The same decoders come as plain scripts.
  useWasm: false,
};
const FIT = "auto";

interface Found { current: number; total: number; none: boolean }

/** The pages of a PDF, to scroll through, search, zoom and copy from. */
export function PdfPages({ data }: { data: Uint8Array }) {
  const box = useRef<HTMLDivElement>(null), finder = useRef<HTMLInputElement>(null);
  const viewing = useRef<PDFViewer>(null);
  const [page, setPage] = useState(1), [pages, setPages] = useState(0);
  const [found, setFound] = useState<Found>(), [broken, setBroken] = useState(false);

  useEffect(() => {
    const container = box.current!, bus = new EventBus(), over = new AbortController();
    const linkService = new PDFLinkService({ eventBus: bus, externalLinkTarget: LinkTarget.BLANK, externalLinkRel: "noopener noreferrer" });
    const findController = new PDFFindController({ eventBus: bus, linkService });
    const viewer = new PDFViewer({ container, eventBus: bus, linkService, findController, annotationMode: AnnotationMode.ENABLE, annotationEditorMode: AnnotationEditorType.DISABLE });
    linkService.setViewer(viewer);
    bus.on("pagesinit", () => { viewer.currentScaleValue = FIT; setPages(viewer.pagesCount); viewing.current = viewer; });
    bus.on("pagechanging", ({ pageNumber }: { pageNumber: number }) => setPage(pageNumber));
    const count = ({ matchesCount }: { matchesCount: { current: number; total: number } }) => setFound({ ...matchesCount, none: false });
    bus.on("updatefindmatchescount", count);
    bus.on("updatefindcontrolstate", ({ state, matchesCount }: { state: number; matchesCount: { current: number; total: number } }) => setFound({ ...matchesCount, none: state === FindState.NOT_FOUND }));
    // It takes the data over for good, and React may start this twice.
    const loading = getDocument({ data: data.slice(), ...parts });
    loading.promise.then((document) => { if (!over.signal.aborted) { viewer.setDocument(document); linkService.setDocument(document); } }, () => { if (!over.signal.aborted) setBroken(true); });
    const resized = new ResizeObserver(() => { if (viewer.pagesCount && viewer.currentScaleValue === FIT) viewer.currentScaleValue = FIT; });
    resized.observe(container);
    return () => { over.abort(); resized.disconnect(); viewing.current = null; viewer.setDocument(null as never); void loading.destroy(); };
  }, [data]);

  const find = (query: string, again?: "next" | "previous") => {
    if (!query) setFound(undefined);
    viewing.current?.eventBus.dispatch("find", { source: null, type: again ? "again" : "", query, caseSensitive: false, entireWord: false, highlightAll: true, findPrevious: again === "previous", matchDiacritics: false });
  };
  const goTo = (number: number) => { if (viewing.current) viewing.current.currentPageNumber = Math.min(pages, Math.max(1, number)); };
  const startFinding = useEffectEvent((e: KeyboardEvent) => {
    if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== "f") return;
    e.preventDefault();
    finder.current?.select();
  });
  useEffect(() => {
    const listen = (e: KeyboardEvent) => startFinding(e);
    addEventListener("keydown", listen);
    return () => removeEventListener("keydown", listen);
  }, []);

  return <>
    <div className="pdf-bar" role="toolbar" aria-label="Pages">
      <div className="pdf-group">
        <Button look="quiet" icon="previous" aria-label="Previous page" disabled={page <= 1} onClick={() => goTo(page - 1)} />
        <PageNumber key={page} page={page} pages={pages} onGo={goTo} />
        <Button look="quiet" icon="next" aria-label="Next page" disabled={page >= pages} onClick={() => goTo(page + 1)} />
      </div>
      <div className="pdf-group">
        <Button look="quiet" icon="minus" aria-label="Smaller" disabled={!pages} onClick={() => viewing.current!.decreaseScale()} />
        <Button look="quiet" icon="plus" aria-label="Larger" disabled={!pages} onClick={() => viewing.current!.increaseScale()} />
      </div>
      <form className="pdf-find" role="search" onSubmit={(e) => { e.preventDefault(); find(finder.current!.value, "next"); }}>
        <input ref={finder} className="field" type="search" aria-label="Find in this file" placeholder="Find" autoComplete="off" disabled={!pages} onChange={(e) => find(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && e.shiftKey) { e.preventDefault(); find(e.currentTarget.value, "previous"); } }} />
        <span className="small soft" role="status">{found && (found.none ? "Not found" : found.total > 0 && `${found.current} of ${found.total}`)}</span>
      </form>
    </div>
    <div className="pdf-frame">
      {broken ? <Notice role="alert">This file can't be shown here. Download it and open it in another app.</Notice> : !pages && <Loading />}
      <div ref={box} className="pdf-pages" tabIndex={0} role="region" aria-label="Pages of this file"><div className="pdfViewer" /></div>
    </div>
  </>;
}

/** It starts afresh on every page, so what is half typed goes when the student scrolls on. */
function PageNumber({ page, pages, onGo }: { page: number; pages: number; onGo: (page: number) => void }) {
  const [typed, setTyped] = useState(String(page));
  return <form className="pdf-page" onSubmit={(e) => { e.preventDefault(); const number = Number(typed); if (Number.isInteger(number) && number > 0) onGo(number); else setTyped(String(page)); }}>
    <input className="field" aria-label="Page" inputMode="numeric" autoComplete="off" value={typed} disabled={!pages} onChange={(e) => setTyped(e.target.value)} onFocus={(e) => e.target.select()} onBlur={() => setTyped(String(page))} />
    <span className="small soft">of {pages || "…"}</span>
  </form>;
}
