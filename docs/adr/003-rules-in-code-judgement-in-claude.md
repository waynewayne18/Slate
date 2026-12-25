# ADR-003: Rules in code, judgement in Claude

**Status:** Accepted
**Date:** 2026-12-25

## Context
Language models write and judge text well, but are unreliable at counting, remembering and following fixed rules.

## Decision
Claude writes content and judges each mark-scheme point. Code does the rest:

- plans cycles, recall questions, quickfire and tests (`packages/engine`)
- marks multiple choice, shuffles options and adds up marks, capped at what each point is worth
- drops broken questions, finds ideas with fewer than two variations and asks once more for those
- keeps a link in the notes only if the web search step returned it

A mark scheme is written with its question and never changed when marking, so everyone's answer meets the same standard.

## Consequences
- Easier: testing the study rules without calling Claude.
- "Every possible question" can't be proven. The app asks Claude to list every examinable idea, checks each has two variations, and lists any gaps in the Material tab.
