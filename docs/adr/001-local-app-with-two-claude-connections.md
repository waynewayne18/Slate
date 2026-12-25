# ADR-001: A local app with two ways to reach Claude

**Status:** Accepted, pending Wayne's answer on who will use it
**Date:** 2026-12-25

## Context
The app should use a Claude subscription or an API key. Anthropic lets a person use their own plan through Claude Code, but doesn't let a third-party app offer Claude sign-in or route other people's requests through a plan ([legal and compliance](https://code.claude.com/docs/en/legal-and-compliance)). It tells developers to use API keys.

## Decision
Run on the student's computer, bound to `127.0.0.1`. Everything talks to one interface, `AiProvider`, with two implementations: one runs the installed Claude Code, the other uses the official SDK with a key.

## Options considered
| | Local app | Hosted website |
|---|---|---|
| Subscription | Works through the owner's own Claude Code | Not allowed for its users |
| Privacy | Notes stay on the computer | Needs accounts and storage |
| Use on a phone | No | Yes |
| Running cost | None | Hosting |

## Consequences
- Easier: privacy, setup, no accounts.
- Harder: using it on several devices. If that matters later, host `apps/server` with API keys only.
- Revisit if Anthropic changes its terms. Only `apps/server/src/ai` would change.
