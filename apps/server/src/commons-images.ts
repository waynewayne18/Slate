import { z } from "zod";
import type { FindImage } from "./normalise.ts";

const Reply = z.object({ query: z.object({ pages: z.record(z.string(), z.object({
  index: z.number(),
  imageinfo: z.array(z.object({ thumburl: z.string(), descriptionurl: z.string(), extmetadata: z.record(z.string(), z.object({ value: z.unknown() })) })),
})) }).optional() });
const clean = (v: unknown) => String(v ?? "").replace(/<[^>]*>/g, "").trim();

/** Wikimedia Commons, because its images are free to reuse and carry an author and licence to credit. */
export const findCommonsImage: FindImage = async (phrase) => {
  const url = new URL("https://commons.wikimedia.org/w/api.php");
  url.search = new URLSearchParams({ action: "query", format: "json", generator: "search", gsrnamespace: "6", gsrlimit: "1", gsrsearch: `${phrase} filetype:bitmap|drawing`, prop: "imageinfo", iiprop: "url|extmetadata", iiurlwidth: "900" }).toString();
  const response = await fetch(url, { headers: { "User-Agent": "study-app/0.1" }, signal: AbortSignal.timeout(15_000) });
  if (!response.ok) return undefined;
  const info = Object.values(Reply.parse(await response.json()).query?.pages ?? {}).sort((a, b) => a.index - b.index)[0]?.imageinfo[0];
  if (!info) return undefined;
  const meta = info.extmetadata;
  return { url: info.thumburl, credit: [clean(meta.Artist?.value), clean(meta.LicenseShortName?.value)].filter(Boolean).join(", ") || "Wikimedia Commons", creditUrl: info.descriptionurl };
};
