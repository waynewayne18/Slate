import { describe, expect, it } from "vitest";
import { mark } from "../src/marking.ts";
import type { Written } from "../src/sample.ts";
import { databases, samples } from "../src/samples/index.ts";

const questions = [...samples, databases].flatMap((s) => s.categories).flatMap((c) => c.concepts).flatMap((x) => [...x.ideas, ...(x.spare ?? [])]).flatMap((i) => i.questions);
const written = questions.filter((q): q is Written => "points" in q);
const full = (q: Written) => q.points.reduce((n, [, marks]) => n + marks, 0);
function marksFor(q: Written, studentAnswer: string): number {
  const patterns = new Map(q.points.map(([point, , pattern]) => [point, pattern]));
  return mark({ question: q.ask, markScheme: q.points.map(([point, marks], index) => ({ index, point, marks })), studentAnswer }, (point) => patterns.get(point)).points.reduce((n, p) => n + p.awarded, 0);
}
const question = (part: string) => written.find((q) => q.ask.includes(part))!;

describe("every written question in the samples", () => {
  it.each(written.map((q) => [q.ask.slice(0, 60), q] as const))("%s", (_, q) => {
    expect(marksFor(q, q.good), "a good answer").toBe(full(q));
    expect(marksFor(q, q.model), "the model answer").toBe(full(q));
    expect(marksFor(q, q.weak), "a weak answer").toBeGreaterThan(0);
    expect(marksFor(q, q.weak), "a weak answer").toBeLessThan(full(q));
    expect(marksFor(q, q.ask), "the question, copied").toBe(0);
    expect(marksFor(q, "I don't know, sorry. Maybe it is something to do with computers and stuff?"), "nonsense").toBe(0);
  });
});

/** How students write: short, without capitals, and in their own words. */
it.each([
  ["protects and how the sender learns its limit", "flow control = don't overwhelm the receiver, it says its window size in each ack. congestion control = don't overwhelm the network, sender works it out from loss", 3, 4],
  ["Say what TCP would do after a loss", "tcp stops and retransmits, everything behind it is blocked. by the time it arrives the moment is gone. a dropped udp packet = tiny glitch", 2, 3],
  ["Host B has been plugged into", "the /25 means the host part is 7 bits so the ranges are 0-127 and 128-255. B is .140 so it's in the other subnet. it would try to go via the default gateway. should be between 2 and 126", 3, 4],
  ["Host B has been plugged into", "The cable is broken", 0, 0],
  ["Name the two headers involved", "server doesn't remember anything between requests. Set-Cookie: id=123 comes back in the response, browser stores it and sends Cookie: id=123 each time. shop uses id to load the basket from its database", 4, 4],
  ["Work out the average turnaround time", "FCFS: A=6 B=9 C=12 avg=9. SJF: B=3 C=6 A=12 avg=7. short jobs aren't stuck behind A", 5, 5],
  ["Translate virtual address 3000", "3000 mod 1024 = 952, page 2 -> frame 5 -> 5*1024+952=6072", 4, 4],
])("marks a hurried answer to “%s” fairly: %s", (part, answer, least, most) => {
  const marks = marksFor(question(part), answer);
  expect(marks).toBeGreaterThanOrEqual(least);
  expect(marks).toBeLessThanOrEqual(most);
});

it("says what is missing", () => {
  const { points, feedback } = mark({ question: "Why?", markScheme: [{ index: 0, point: "Routers drop packets when their queues are full", marks: 2 }], studentAnswer: "The router's queue." }, () => undefined);
  expect(points[0]).toMatchObject({ awarded: 1, reason: expect.stringContaining("“drop”") });
  expect(feedback).toContain("your own AI reads for meaning");
});
