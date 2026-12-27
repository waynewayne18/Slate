# ADR-006: What students can tell the AI

**Status:** Accepted\
**Date:** 2026-12-27\
**Deciders:** The maintainer

## Context

Students can write instructions for the AI in `snow.md`, ask for a change directly, and rate what it makes. All of that ends up in the requests Snow Study sends. So it could be used to break the format Snow Study reads, to get hateful or dangerous text out of the AI, or to turn Snow Study into a general chat.

Snow Study runs on the student's own computer, with the student's own AI. Nobody can stop someone from changing the code. What Snow Study can do is refuse to help.

## Decision

- The guidelines are one list, in `packages/shared/src/guidelines.ts`. The screens show it, and the AI that checks what a student writes is given the same words.
- Code looks first: it removes hidden characters, and refuses text that is too long or holds a key or password before anything is sent. Then the AI judges the rest. Only text that passed is used, and it is checked again after each change.
- What passed goes along as the student's wishes, below Snow Study's own rules. Only requests that write, mark or explain something get it. The check itself never does.
- The AI has no tools for files, programs or settings, and the screens never run what it writes. So the most that a trick can change is words.
- Ratings change what is asked of the AI. They don't train a model. Snow Study suggests a line for `snow.md` when it sees a pattern, and the student decides.
- Each part that learns can be switched off in Settings.

## Options considered

| | A. Code, then the AI | B. A list of forbidden words | C. No check, only rules in the request |
|---|---|---|---|
| Understands code words and other languages | Yes | No | Partly |
| Refuses a history course on racism by mistake | Rarely | Often | Rarely |
| Costs tokens | A few, only when something was changed | None | None |
| Says why something was refused | Yes | Only which word | No |

We chose A. The rules of C are in every request as well, because a check can miss something.

## Consequences

- One list to change when the guidelines change.
- A weaker AI checks less well. What it can do is still limited by the other points.
- Saving `snow.md` needs a connected AI.
- Learning works with every AI Snow Study supports, and what is learned stays with the student when they switch.
