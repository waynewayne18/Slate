import type { FindImage } from "@snow/core";
import { z } from "zod";

const API = "https://commons.wikimedia.org/w/api.php";
/** One of the widths that Wikimedia keeps ready. */
const WIDTH = 960;

const Note = z.object({ value: z.coerce.string() }).optional();
const Picture = z.object({
  thumburl: z.string().startsWith("https://upload.wikimedia.org/"),
  descriptionurl: z.string().startsWith("https://commons.wikimedia.org/"),
  extmetadata: z.object({ Artist: Note, LicenseShortName: Note }),
});
const Found = z.object({ query: z.object({ pages: z.array(z.object({ index: z.number(), imageinfo: z.array(z.unknown()).default([]) })) }).optional() });

/** Looks for a freely licensed picture on Wikimedia Commons. Its credit has to be shown wherever the picture is. */
export const findOnCommons = (fetch: typeof globalThis.fetch = globalThis.fetch): FindImage => async (phrase) => {
  const query = new URLSearchParams({
    action: "query", format: "json", formatversion: "2",
    generator: "search", gsrnamespace: "6", gsrlimit: "5", gsrsearch: `filetype:bitmap|drawing ${phrase}`,
    prop: "imageinfo", iiprop: "url|extmetadata", iiurlwidth: String(WIDTH), iiextmetadatafilter: "Artist|LicenseShortName",
  });
  const reply = await fetch(`${API}?${query}`, { headers: { "user-agent": "Snow-Study/0.1" }, signal: AbortSignal.timeout(10_000) });
  if (!reply.ok) throw new Error(`Wikimedia Commons answered ${reply.status}.`);
  const pages = Found.parse(await reply.json()).query?.pages ?? [];
  for (const { imageinfo } of pages.sort((a, b) => a.index - b.index)) {
    const picture = Picture.safeParse(imageinfo[0]).data, licence = picture?.extmetadata.LicenseShortName?.value;
    if (picture && licence) return { url: picture.thumburl, credit: `${plain(picture.extmetadata.Artist?.value) || "Unknown author"}, ${licence}, Wikimedia Commons`, creditUrl: picture.descriptionurl };
  }
  return undefined;
};

const entities: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#039;": "'", "&#39;": "'", "&nbsp;": " " };
/** Authors come as a piece of HTML, with links and sometimes a whole paragraph. */
const plain = (html = "") => html.replace(/<[^>]*>/g, " ").replace(/&[#\w]+;/g, (entity) => entities[entity] ?? entity).replace(/\s+/g, " ").trim().slice(0, 120);
