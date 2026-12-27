import { beforeEach, expect, it } from "vitest";
import { HeadStart } from "../src/connections/head-start.ts";

const NOTES = "Notes. ".repeat(400), MINUTE = 60_000;
let clock: number, start: HeadStart, sent: string[], replies: Map<string, { begin: () => void; end: () => void; fail: () => void }>;
beforeEach(() => { clock = 0; start = new HeadStart(() => clock); sent = []; replies = new Map(); });

const ask = (name: string, beginning = NOTES) => start.run(beginning, (begun) => {
  sent.push(name);
  return new Promise<string>((resolve, reject) => { replies.set(name, { begin: begun, end: () => resolve(name), fail: () => reject(new Error("no")) }); });
});
const settled = () => new Promise((done) => setTimeout(done));

it("lets the first of several go ahead until its reply begins", async () => {
  const all = Promise.all(["a", "b", "c"].map((name) => ask(name)));
  await settled();
  expect(sent).toEqual(["a"]);
  replies.get("a")!.begin();
  await settled();
  expect(sent).toEqual(["a", "b", "c"]);
  for (const { end } of replies.values()) end();
  expect(await all).toEqual(["a", "b", "c"]);
});
it("holds back nothing that begins differently or is short", async () => {
  void ask("a"); void ask("b", `${NOTES}!`); void ask("c", "Hi"); void ask("d", "Hi");
  await settled();
  expect(sent).toEqual(["a", "b", "c", "d"]);
});
it("lets the others go when the first one fails", async () => {
  const first = ask("a"), second = ask("b");
  replies.get("a")!.fail();
  await expect(first).rejects.toThrow("no");
  await settled();
  expect(sent).toEqual(["a", "b"]);
  replies.get("b")!.end();
  expect(await second).toBe("b");
});
it("starts over once Claude has forgotten, which every use puts off", async () => {
  void ask("a"); replies.get("a")!.begin();
  for (const name of ["b", "c"]) { clock += 3 * MINUTE; void ask(name); await settled(); }
  expect(sent).toEqual(["a", "b", "c"]);
  clock += 5 * MINUTE;
  void ask("d"); void ask("e");
  await settled();
  expect(sent).toEqual(["a", "b", "c", "d"]);
});
