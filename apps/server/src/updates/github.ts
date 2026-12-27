import { isNewer, type FindRelease } from "@snow/core";
import { SnowError } from "@snow/shared";
import { z } from "zod";

/** By the number of the repository, which stays the same when its name changes. */
const RELEASES = "https://api.github.com/repositories/1510877289/releases?per_page=30";
/** Everything that is offered as a link looks like this, whatever the reply says. The repository can get another name, and its owner stays. */
const PAGE = /^https:\/\/github\.com\/waynewayne18\/[\w.-]+\/releases\/[\w./-]+$/;

/** One that is named after a version. A release made by hand can have any other name, and those are passed over. */
const Versioned = z.object({
  tag_name: z.string().regex(/^v\d+(\.\d+)+$/), prerelease: z.literal(false),
  html_url: z.string().regex(PAGE),
  assets: z.array(z.object({ name: z.string(), browser_download_url: z.string().regex(PAGE) })),
});

const SYSTEMS: Partial<Record<NodeJS.Platform, string>> = { darwin: "mac", win32: "windows", linux: "linux" };
/** How the name of the zip for a computer ends. The desktop app's scripts/paths.ts gives it. */
export const zipEnding = (platform: NodeJS.Platform, arch: string) => `-${SYSTEMS[platform]}-${arch}.zip`;

interface Options {
  /** Whether the published zips have everything that this copy has. */
  replaceable: boolean;
  fetch?: typeof globalThis.fetch;
  platform?: NodeJS.Platform;
  arch?: string;
}
/** Asks GitHub for the newest version of Snow Study. It never shows drafts. Nothing about the student or their work is sent. */
export const findOnGitHub = ({ replaceable, fetch = globalThis.fetch, platform = process.platform, arch = process.arch }: Options): FindRelease => async () => {
  const reply = await fetch(RELEASES, { headers: { accept: "application/vnd.github+json", "user-agent": "Snow-Study" }, signal: AbortSignal.timeout(10_000) })
    .catch(() => { throw new SnowError("Snow Study couldn't reach GitHub. Check that you're connected to wifi, then try again.", "unavailable"); });
  const all = reply.ok ? z.array(z.unknown()).safeParse(await reply.json().catch(() => undefined)).data : undefined;
  if (!all) throw new SnowError("GitHub couldn't say which version is newest. Try again in an hour.", "unavailable");
  const versions = all.flatMap((release) => Versioned.safeParse(release).data ?? []).map((release) => ({ ...release, version: release.tag_name.slice(1) }));
  const newest = versions.reduce<typeof versions[number] | undefined>((best, one) => (!best || isNewer(one.version, best.version) ? one : best), undefined);
  if (!newest) return undefined;
  const zip = replaceable ? newest.assets.find(({ name }) => name.endsWith(zipEnding(platform, arch))) : undefined;
  return { version: newest.version, page: newest.html_url, ...(zip ? { download: zip.browser_download_url } : {}) };
};
