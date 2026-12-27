import { maxUploadBytes, SnowError, type FileData } from "@snow/shared";

/** AIs shrink longer pictures themselves, and refuse ones of more than a few megabytes. Photos from a phone are both. */
const LONGEST_SIDE = 2500, HEAVIEST = 3_000_000;

/** Why a file can't go in, for the reasons that are clear before it is sent. */
export const whyNot = (file: File) => (file.size > maxUploadBytes ? `That's too big. Snow Study takes up to ${maxUploadBytes / 1024 ** 2} MB at a time.` : undefined);

/** A file's content, with a big picture made small enough for an AI. */
export async function readFile(file: File): Promise<FileData> {
  const why = whyNot(file);
  if (why) throw new SnowError(why, "invalid");
  const content = file.type.startsWith("image/") ? await forAi(file) : file;
  return { name: file.name, type: content.type, data: new Uint8Array(await content.arrayBuffer()) };
}

/** Some browsers can open kinds of picture that AIs can't, such as an iPhone's HEIC, so those are written out as JPEG too. */
async function forAi(file: File): Promise<Blob> {
  const picture = await createImageBitmap(file).catch(() => undefined);
  // The server knows what to say about what the browser can't open.
  if (!picture) return file;
  const scale = Math.min(1, LONGEST_SIDE / Math.max(picture.width, picture.height));
  if (scale === 1 && file.size <= HEAVIEST && /\/(png|jpeg|webp|gif)$/.test(file.type)) return file;
  const canvas = new OffscreenCanvas(Math.round(picture.width * scale), Math.round(picture.height * scale)), pen = canvas.getContext("2d")!;
  // JPEG has no transparency, and would show it as black.
  pen.fillStyle = "#fff";
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  return canvas.convertToBlob({ type: "image/jpeg", quality: 0.9 });
}
