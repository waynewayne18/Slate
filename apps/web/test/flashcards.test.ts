import { describe, expect, it } from "vitest";
import type { Card, Outline } from "@snow/shared";
import { groupCards, inOrder, notKnown, searchCards } from "../src/features/flashcards/cards.ts";

const concept = (id: string, name = id) => ({ id, name, summary: "" });
const outline: Outline = { sourceIds: [], categories: [{ id: "graphs", name: "Graphs", concepts: [concept("paths", "Shortest paths"), concept("trees")] }, { id: "empty", name: "Empty", concepts: [concept("none")] }, { id: "sorting", name: "Sorting", concepts: [concept("heap")] }] };
const card = (id: string, conceptId: string, front = "", back = ""): Card => ({ id, conceptId, front, back });
const cards = [card("h1", "heap", "How fast is heapsort?", "O(n log n)"), card("t1", "trees", "What is a leaf?", "A node without children"), card("p1", "paths", "Who thought of Dijkstra's algorithm in a café?", "Edsger Dijkstra"), card("p2", "paths", "What does `d[v]` hold?", "The best distance so far")];
const groups = groupCards(cards, outline);
const found = (search: string) => searchCards(groups, search).flatMap((g) => g.cards.map((c) => c.id));

it("puts cards in the order the topic is learned and leaves out empty categories", () => {
  expect(groups.map((g) => [g.name, g.cards.map((c) => c.id)])).toEqual([["Graphs", ["p1", "p2", "t1"]], ["Sorting", ["h1"]]]);
  expect(groups[0]!.cards[0]!.concept).toBe("Shortest paths");
});

it("keeps a shuffled deck as it was when more cards arrive", () => {
  const order = ["t1", "h1", "p1"];
  expect(inOrder(cards, order).map((c) => c.id)).toEqual(["t1", "h1", "p1", "p2"]);
  expect(inOrder(cards.slice(0, 2), order).map((c) => c.id)).toEqual(["t1", "h1"]);
});

describe("searching", () => {
  it("looks in the question, the answer and the concept", () => { expect(found("leaf")).toEqual(["t1"]); expect(found("children")).toEqual(["t1"]); expect(found("shortest")).toEqual(["p1", "p2"]); });
  it("needs every word, in any order", () => { expect(found("cafe dijkstra")).toEqual(["p1"]); expect(found("cafe heapsort")).toEqual([]); });
  it("takes symbols as they are", () => { expect(found("O(n")).toEqual(["h1"]); expect(found("d[v]")).toEqual(["p2"]); expect(found(".*")).toEqual([]); });
  it("shows everything for an empty search", () => expect(found("  ")).toHaveLength(4));
});

it("still has to learn the cards that were missed and the ones not looked at yet", () => {
  expect(notKnown(cards, { h1: "known", t1: "missed" }).map((c) => c.id)).toEqual(["t1", "p1", "p2"]);
});
