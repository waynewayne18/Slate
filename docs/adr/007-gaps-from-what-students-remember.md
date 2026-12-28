# ADR-007: Gaps from what students remember

**Status:** Accepted
**Date:** 2026-12-28

## Context

A student who knows half of a topic already shouldn't have to answer questions on all of it before Snow Study notices. They should be able to write down what they remember and get questions on the rest.

## Decision

- The AI compares the text with the material and gives each concept a state (solid, partly, wrong or missing) and the ideas that were missing. That is all it does.
- Code decides what to ask. `packages/engine/src/recall.ts` puts the gaps first, starts with the missing ideas and picks easier or harder questions by the state. See [ADR-005](005-rules-in-code-judgement-in-the-ai.md).
- It isn't a mark. It doesn't change progress, and three newer answers on a concept count for more than what was written about it.
- The student can change a state, because the AI can misread a rough note.

## Options considered

**A. New questions written for the gaps.** For: they fit exactly. Against: it costs tokens every time, and the question bank covers each idea already.

**B. The AI picks the questions.** For: less code. Against: a different result every time, nothing to test, and another request before each session.

**C. The AI finds the gaps, code picks from the bank.** We chose this one.

## Consequences

- One request for each text and none for the session that follows.
- A topic with few questions on an idea has little to choose from. The student can add more.
- Everything is kept in `recalls.json` in the topic's folder.
