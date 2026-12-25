import { useEffect, useState } from "react";
import type { Draft } from "./draft.ts";

/** Browsers repeat `dragover` a few times a second for as long as a file is over the page. */
const GONE_MS = 500;

/** Puts files and text that are dropped or pasted anywhere on the page into the draft. Returns whether a file is over the page now. */
export function useIncoming(draft: Draft): boolean {
  const [over, setOver] = useState(false);
  useEffect(() => {
    let timer = 0;
    const leave = () => { clearTimeout(timer); setOver(false); };
    const drag = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes("Files")) return;
      e.preventDefault();
      setOver(true);
      clearTimeout(timer);
      timer = window.setTimeout(leave, GONE_MS);
    };
    const drop = (e: DragEvent) => {
      if (!e.dataTransfer?.files.length) return;
      e.preventDefault();
      leave();
      draft.addFiles([...e.dataTransfer.files]);
    };
    const paste = (e: ClipboardEvent) => {
      if (!e.clipboardData) return;
      const files = filesIn(e.clipboardData), text = e.clipboardData.getData("text/plain");
      const typing = e.target instanceof Element && e.target.closest("input, textarea");
      if (files.length) draft.addFiles(files);
      else if (text.trim() && !typing) draft.append(text);
      else return;
      e.preventDefault();
    };
    document.addEventListener("dragenter", drag); document.addEventListener("dragover", drag);
    document.addEventListener("drop", drop); document.addEventListener("paste", paste);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("dragenter", drag); document.removeEventListener("dragover", drag);
      document.removeEventListener("drop", drop); document.removeEventListener("paste", paste);
    };
  }, [draft]);
  return over;
}

/** Word and Excel put a picture of the text beside the text itself. Then the text is what was meant. */
function filesIn(clipboard: DataTransfer): File[] {
  if (clipboard.types.includes("text/html") && clipboard.getData("text/plain").trim()) return [];
  // Every picture copied to the clipboard is called "image.png".
  return [...clipboard.files].map((file) => /^image\.\w+$/.test(file.name) ? new File([file], file.name.replace("image", "Pasted picture"), { type: file.type }) : file);
}
