import type { FileData } from "@slate/shared";

/** Hands a file to the browser as a download. */
export function saveFile({ name, type, data }: FileData): void {
  const url = URL.createObjectURL(new Blob([data as Uint8Array<ArrayBuffer>], { type }));
  Object.assign(document.createElement("a"), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
