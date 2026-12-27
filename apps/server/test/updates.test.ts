import { expect, it } from "vitest";
import { findOnGitHub } from "../src/updates/github.ts";

const pages = "https://github.com/waynewayne18/SnowStudy/releases/";
const zip = (name: string) => ({ name, browser_download_url: `${pages}download/v0.2.0/${name}`, size: 1 });
const latest = { tag_name: "v0.2.0", html_url: `${pages}tag/v0.2.0`, prerelease: false, assets: ["mac-arm64", "mac-x64", "windows-x64", "linux-x64"].map((kind) => zip(`Snow-Study-0.2.0-${kind}.zip`)) };
const look = (reply: () => Response | Promise<Response>, options = {}) => findOnGitHub({ replaceable: true, platform: "darwin", arch: "arm64", fetch: async () => reply(), ...options })();
const failed = (message: RegExp) => ({ kind: "unavailable", message: expect.stringMatching(message) as string });

it("offers the zip for this kind of computer", async () => {
  expect(await look(() => Response.json([latest]))).toEqual({ version: "0.2.0", page: `${pages}tag/v0.2.0`, download: `${pages}download/v0.2.0/Snow-Study-0.2.0-mac-arm64.zip` });
  expect((await look(() => Response.json([latest]), { platform: "win32", arch: "x64" }))?.download).toContain("windows-x64");
  expect(await look(() => Response.json([latest]), { platform: "freebsd" })).not.toHaveProperty("download");
});
it("offers no zip for a copy that has more in it than the zips do", async () => {
  expect(await look(() => Response.json([latest]), { replaceable: false })).toEqual({ version: "0.2.0", page: `${pages}tag/v0.2.0` });
});
it("takes the highest version, and passes over releases that aren't named after one or aren't finished", async () => {
  const named = (tag: string, more = {}) => ({ ...latest, tag_name: tag, html_url: `${pages}tag/${tag}`, ...more });
  expect(await look(() => Response.json([named("latest_mac_zip"), named("v0.9.0"), named("v0.10.0"), named("v2.0.0", { prerelease: true }), named("v0.2.0")]))).toMatchObject({ version: "0.10.0", page: `${pages}tag/v0.10.0` });
  expect(await look(() => Response.json([named("latest_mac_zip")]))).toBeUndefined();
  expect(await look(() => Response.json([]))).toBeUndefined();
});
it("still finds them after the repository got another name", async () => {
  const renamed = JSON.parse(JSON.stringify([latest]).replaceAll("waynewayne18/SnowStudy", "waynewayne18/another-name")) as unknown;
  expect((await look(() => Response.json(renamed)))?.download).toBe("https://github.com/waynewayne18/another-name/releases/download/v0.2.0/Snow-Study-0.2.0-mac-arm64.zip");
});
it("says what to do when it can't look", async () => {
  await expect(look(() => { throw new TypeError("fetch failed"); })).rejects.toMatchObject(failed(/connected to wifi/));
  await expect(look(() => Response.json({ message: "API rate limit exceeded" }, { status: 403 }))).rejects.toMatchObject(failed(/in an hour/));
  await expect(look(() => new Response("<html>Sign in to campus wifi</html>"))).rejects.toMatchObject(failed(/in an hour/));
});
it("never offers a link to anywhere but Snow Study's own releases", async () => {
  for (const page of ["https://github.com/someone/Snow-Study/releases/tag/v0.2.0", "javascript:alert(1)"]) expect(await look(() => Response.json([{ ...latest, html_url: page }]))).toBeUndefined();
  expect(await look(() => Response.json([{ ...latest, assets: [{ name: "Snow-Study-0.2.0-mac-arm64.zip", browser_download_url: "https://elsewhere.example/a.zip" }] }]))).toBeUndefined();
});
