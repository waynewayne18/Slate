import { expect, it } from "vitest";
import { findOnCommons } from "../src/images/commons.ts";

const page = (index: number, name: string, more: object = {}) => ({
  pageid: index, ns: 6, title: `File:${name}.jpg`, index,
  imageinfo: [{
    thumburl: `https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/${name}.jpg/960px-${name}.jpg`, thumbwidth: 960, url: `https://upload.wikimedia.org/wikipedia/commons/a/ab/${name}.jpg`,
    descriptionurl: `https://commons.wikimedia.org/wiki/File:${name}.jpg`,
    extmetadata: { Artist: { value: '<a href="//commons.wikimedia.org/wiki/User:X">Ada &amp; Co</a>', source: "x" }, LicenseShortName: { value: "CC BY-SA 4.0", source: "x" } }, ...more,
  }],
});
const search = async (pages: object[] | undefined) => {
  const asked: { url: URL; headers: Headers }[] = [];
  const found = await findOnCommons(async (url, init) => {
    asked.push({ url: new URL(String(url)), headers: new Headers(init?.headers) });
    return Response.json({ batchcomplete: true, ...(pages ? { query: { pages } } : {}) });
  })("network switch");
  return { found, asked: asked[0]! };
};

it("takes the best match that has a licence, with its credit in plain words", async () => {
  const { found, asked } = await search([page(3, "Third"), page(2, "Second"), page(1, "First", { extmetadata: {} })]);
  expect(found).toEqual({ url: "https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Second.jpg/960px-Second.jpg", credit: "Ada & Co, CC BY-SA 4.0, Wikimedia Commons", creditUrl: "https://commons.wikimedia.org/wiki/File:Second.jpg" });
  expect(asked.url.searchParams.get("gsrsearch")).toBe("filetype:bitmap|drawing network switch");
  expect(asked.headers.get("user-agent")).toBe("Snow-Study/0.1");
});
it("never points a picture or a link anywhere else", async () => {
  expect((await search([page(1, "A", { thumburl: "https://elsewhere.example/a.jpg" }), page(2, "B", { descriptionurl: "javascript:alert(1)" })])).found).toBeUndefined();
});
it("finds nothing when there is nothing", async () => { expect((await search(undefined)).found).toBeUndefined(); });
it("fails when Commons is down, so that the caller can go without", async () => {
  await expect(findOnCommons(async () => new Response("", { status: 503 }))("x")).rejects.toThrow("503");
});
