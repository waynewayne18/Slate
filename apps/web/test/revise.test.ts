import { describe, expect, it } from "vitest";
import { SlateError, type AskEvents, type NoteSection, type Outline } from "@slate/shared";
import { sectionsOf } from "../src/features/notes/sections.ts";
import { lastAbove, startersFor } from "../src/features/revise/sections.ts";
import { ask, loadPast, newConversation, toExchanges, type Conversation } from "../src/features/revise/tutor/conversation.ts";
import { joinQuote, splitQuote, tidyQuote } from "../src/features/revise/tutor/quote.ts";

const outline: Outline = { sourceIds: [], categories: ["Transport", "Network", "Link"].map((name) => ({ id: name.toLowerCase(), name, concepts: [{ id: `${name}-1`, name: `${name} basics`, summary: "" }] })) };
const notes = (categoryId: string): NoteSection => ({ categoryId, title: categoryId, conceptIds: [], blocks: [], related: [] });

it("keeps a section's number while the ones before it are still being written", () => {
  expect(sectionsOf(outline, [notes("link")]).map((s) => [s.number, s.title, !!s.notes])).toEqual([[1, "Transport", false], [2, "Network", false], [3, "link", true]]);
});

it("finds what is being read", () => {
  expect(lastAbove([100, 900, 1700], 300)).toBe(0);
  expect(lastAbove([-900, 250, 1100], 300)).toBe(1);
  expect(lastAbove([400, 900], 300)).toBe(0);
  expect(lastAbove([], 300)).toBe(0);
});

describe("starting questions", () => {
  const section = { title: "Transport", concepts: ["TCP", "UDP", "Ports"] };
  it("are about different concepts", () => expect(startersFor(section, new Set())).toEqual(["Explain TCP more simply", "Give me an example of UDP", "Make me five harder questions on Transport"]));
  it("move on once they have been asked", () => expect(startersFor(section, new Set(["Explain TCP more simply", "Give me an example of UDP", "Make me five harder questions on Transport"]))).toEqual(["Explain UDP more simply", "Give me an example of Ports", "Make me five harder questions on Transport"]));
  it("still offer questions when a section has no concepts", () => expect(startersFor({ title: "Transport", concepts: [] }, new Set())).toHaveLength(1));
});

describe("quotes", () => {
  it("come apart the way they went together", () => {
    for (const [quote, text] of [["one line", "Why?"], ["two\n  indented lines", "Why?\n\nReally?"], ["only a quote", ""], ["", "only words"]] as const) expect(splitQuote(joinQuote(quote, text))).toEqual({ quote, text });
  });
  it("leave a > alone further down", () => expect(splitQuote("Is a > b?\n> not a quote")).toEqual({ quote: "", text: "Is a > b?\n> not a quote" }));
  it("close the gaps between paragraphs and cut a long passage between words", () => {
    expect(tidyQuote(" First.\r\n\r\n\r\nSecond. ")).toBe("First.\nSecond.");
    const long = tidyQuote("word ".repeat(400));
    expect(long.length).toBeLessThanOrEqual(601);
    expect(long).toMatch(/word…$/);
  });
});

describe("the chat", () => {
  const start = () => {
    let now: Conversation = newConversation;
    return { change: (update: (c: Conversation) => Conversation) => { now = update(now); }, get now() { return now; } };
  };
  const at = "2026-01-01T00:00:00Z";

  it("pairs each question with its reply", () => {
    expect(toExchanges([{ role: "assistant", text: "Hello", at }, { role: "user", text: "A", at }, { role: "assistant", text: "a", at }, { role: "user", text: "B", at }])).toEqual([{ reply: "Hello" }, { question: "A", reply: "a" }, { question: "B" }]);
  });

  it("shows a reply as it arrives, then keeps the finished one", async () => {
    const chat = start(), seen: string[] = [];
    const api = { ask: async (_: string, __: string, { onText, onStatus }: AskEvents = {}) => { onStatus?.("Thinking"); onText?.("He"); onText?.("llo"); seen.push(`${chat.now.pending?.status}: ${chat.now.pending?.reply}`); return "Hello."; } };
    await ask(api, "t", "Hi", chat.change);
    expect(seen).toEqual(["Thinking: Hello"]);
    expect(chat.now).toMatchObject({ past: [{ question: "Hi", reply: "Hello." }], pending: undefined });
  });

  it("gives everything back when sending fails, even with more typed since", async () => {
    const chat = start();
    const api = { ask: async () => { chat.change((c) => ({ ...c, draft: "And another thing" })); throw new SlateError("Your plan's limit is reached.", "limit"); } };
    await ask(api, "t", joinQuote("a passage", "What is this?"), chat.change);
    expect(chat.now).toMatchObject({ quote: "a passage", draft: "What is this?\n\nAnd another thing", pending: undefined, problem: { message: "Your plan's limit is reached.", kind: "limit" } });
  });

  it("doesn't let a slow load wipe out a reply that came first", async () => {
    const chat = start();
    let answer = () => {};
    const loading = loadPast({ chat: () => new Promise((done) => { answer = () => done([]); }) }, "t", chat.now.past, chat.change);
    await ask({ ask: async () => "Hello." }, "t", "Hi", chat.change);
    answer();
    await loading;
    expect(chat.now.past).toEqual([{ question: "Hi", reply: "Hello." }]);
  });
});
