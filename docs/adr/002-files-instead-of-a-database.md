# ADR-002: Plain files instead of a database

**Status:** Accepted
**Date:** 2026-12-25

## Context
The request asks for questions in a folder per topic, with a folder per category. There is one user, and a topic holds hundreds of questions, not millions.

## Decision
Store JSON files, checked against the schemas in `packages/shared` on every read and replaced atomically on write. Answers and chat are append-only lines, so a crash can't lose earlier ones.

## Options considered
| | JSON files | SQLite |
|---|---|---|
| Matches the request | Yes | No |
| Read or edit by hand | Easy | Needs a tool |
| Queries across much data | Slow | Fast |

## Consequences
- Easier: backing up, inspecting and fixing questions by hand.
- Harder: two copies of the server must not share one folder.
- Only `apps/server/src/storage` knows about files, so a database can replace it.
