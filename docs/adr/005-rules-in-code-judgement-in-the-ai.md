# ADR-005: Rules in code, judgement in the AI

**Status:** Accepted\
**Date:** 2026-12-25\
**Deciders:** The maintainer

## Context

An AI writes and judges text well. It is unreliable at counting, at remembering and at following the same rule every time. Snow Study needs both: questions and fair marks, and sessions that carry on from the exact step where they stopped.

## Decision

The AI writes the content and judges each point of a mark scheme. Code does everything else.

| The AI | Code |
|---|---|
| Finds the categories and concepts in the material | Gives them ids, and keeps those when more material comes |
| Writes questions, each with its mark scheme | Drops the ones that can't be marked fairly, and shuffles the options |
| Is asked for two variations of every idea | Counts them, asks once more for what is missing, and lists the gaps |
| Says for each point whether the answer earns it, and why | Marks multiple choice, adds up the marks, and never gives more than a point is worth |
| Looks for facts that would help, and gives their links | Keeps a link only if the search returned it |
| | Plans cycles, recall questions, quickfire and tests, and works out progress |

A mark scheme is written together with its question and doesn't change afterwards. So the same answer meets the same standard on any day.

## Options considered

| | A. Rules in code, judgement in the AI | B. The AI runs the session | C. No AI after the questions are written |
|---|---|---|---|
| Marks written answers | Yes | Yes | No, only multiple choice |
| Carries on from the exact step | Yes | Not reliably | Yes |
| Tests of the rules | Ordinary ones, in milliseconds | None that can be trusted | Ordinary ones |
| Requests to the AI | One for each written answer | One for every step | None |
| Complexity | Medium | Low | Low |

**A.** For: predictable where it should be, and clever where it has to be. Against: the rules have to be written and tested.

**B.** For: very little code. Against: it forgets, it is slow, and every step costs money.

**C.** For: free to use once a topic is made. Against: written answers with marks are the heart of exam practice.

## Trade-off analysis

Fixed rules can't react to everything a good teacher would notice. In return, a session is the same after a restart, "what I struggle with comes up more" is a formula that a test can check, and most steps are instant and free.

## Consequences

- Easier: changing how a session is built, without touching a prompt.
- Easier: swapping the AI, because it is asked for the same few things.
- "Every question that could be asked" can't be proven. Snow Study asks for every idea that an examiner could test, checks that each has two variations, and shows what is missing in the Material tab.
- An AI can still mark wrongly. The screen shows the scheme and a reason for each point, so the student can judge.
- To look at again: marking the same answer twice when the first mark looks doubtful.

## Action items

1. [x] Test the rules without an AI
2. [x] Never let a mark go above what a point is worth
3. [ ] Compare the marks of the different AIs on the same answers
