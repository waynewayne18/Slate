import { useEffect, useRef } from "react";
import type { FileData, Source } from "@snow/shared";
import { useApi } from "../../../app/api-context.tsx";
import { saveFile } from "../../../app/save-file.ts";
import { useAction, useLoad } from "../../../app/use-load.ts";
import { Await, Button } from "../../../ui/index.tsx";
import { readFile } from "../read-file.ts";
import "./reader.css";

const PDF = "application/pdf";

interface ReaderProps { topic: string; source: Source; /** The source has its file from now on. */ onKept: () => void; onClose: () => void }
/** One piece of material, over the whole window. A PDF or a picture is shown as it is, and anything else as the words that Snow Study took from it. */
export function Reader({ topic, source, onKept, onClose }: ReaderProps) {
  const api = useApi(), { id, name, file: type } = source;
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialog.current!.showModal(); }, []);
  const download = useAction(async () => saveFile(await api.sourceFile(topic, id)));
  return <dialog ref={dialog} className="reader" aria-labelledby="reader-name" onClose={onClose}>
    <header className="reader-head">
      <h2 id="reader-name"><bdi>{name}</bdi></h2>
      {type && <Button look="quiet" icon="download" aria-disabled={download.busy} onClick={download.run}>Download</Button>}
      <Button look="quiet" icon="close" onClick={() => dialog.current!.close()}>Close</Button>
    </header>
    {download.error && <p className="reader-word" role="alert">{download.error}</p>}
    {type === PDF ? <Pdf load={() => api.sourceFile(topic, id)} />
      : type?.startsWith("image/") ? <Picture name={name} load={() => api.sourceFile(topic, id)} />
        : <Words topic={topic} source={source} onKept={onKept} />}
  </dialog>;
}

/** The library that draws a PDF is bigger than the rest of Snow Study, so it is only fetched for one. */
function Pdf({ load }: { load: () => Promise<FileData> }) {
  const both = useLoad(() => Promise.all([load(), import("./pdf.tsx")]), "pdf");
  return <Await load={both}>{([file, { PdfPages }]) => <PdfPages data={file.data} />}</Await>;
}

function Picture({ name, load }: { name: string; load: () => Promise<FileData> }) {
  const file = useLoad(load, "picture"), picture = useRef<HTMLImageElement>(null);
  useEffect(() => {
    if (!file.data) return;
    const url = URL.createObjectURL(new Blob([file.data.data as Uint8Array<ArrayBuffer>], { type: file.data.type }));
    picture.current!.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file.data]);
  return <Await load={file}>{() => <div className="reader-picture"><img ref={picture} alt={name} /></div>}</Await>;
}

function Words({ topic, source, onKept }: Omit<ReaderProps, "onClose">) {
  const api = useApi(), text = useLoad(() => api.sourceText(topic, source.id), "text");
  const picker = useRef<HTMLInputElement>(null);
  const keep = useAction(async (file: File) => { await api.keepFile(topic, source.id, await readFile(file)); onKept(); });
  const lost = !source.file && /\.pdf$/i.test(source.name);
  return <div className="reader-text" tabIndex={0} role="region" aria-label="Words in this material"><div>
    {lost && <div className="reader-lost notched">
      <p>This was added before Snow Study kept whole files, so only its words are here. Choose the same file again to see its pages. Your questions and notes stay as they are.</p>
      {keep.error && <p role="alert">{keep.error}</p>}
      <Button icon="upload" aria-disabled={keep.busy} onClick={() => picker.current!.click()}>Choose the file</Button>
      <input ref={picker} type="file" hidden accept=".pdf" onChange={(e) => { const [file] = e.target.files!; e.target.value = ""; if (file) void keep.run(file); }} />
    </div>}
    {source.file === "application/octet-stream" && <p className="soft">These are the words Snow Study took from the file. To see its layout and pictures, download it.</p>}
    <Await load={text}>{(words) => <p className="reader-words" dir="auto">{words}</p>}</Await>
  </div></div>;
}
