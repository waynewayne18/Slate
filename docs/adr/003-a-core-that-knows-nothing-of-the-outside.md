# ADR-003: A core that knows nothing of the outside

**Status:** Accepted\
**Date:** 2026-12-25\
**Deciders:** The maintainer

## Context

The code should be as modular as possible, so that one part can change without breaking others. Snow Study also has to run in four places that have little in common: a desktop app, a server that is started by hand, a preview that is only a web page, and the tests.

## Decision

The app is split into small packages in one repository, and each may use only the ones named for it.

- `packages/shared` describes the data and `Api`, the one list of everything the screens can ask for.
- `packages/engine` holds the study rules as plain functions.
- `packages/core` is the whole app without its screens. What it needs from outside, such as files, an AI or a PDF, is a short list of interfaces in `ports.ts`.
- Each app fills those in: `apps/server` with the disk and the network, `apps/preview` with memory and a pretend AI.
- `apps/web` only knows `Api`. In the app it goes over HTTP. In the preview it is the core itself, on the same page.

The same idea is used inside the apps. A tab doesn't know another tab, and an AI connection doesn't know another connection. What they share is in a folder above them.

`oxlint.config.ts` lists what may use what, and `npm run lint` refuses the rest. Without that, the rule would last until the first hurry.

## Options considered

| | A. Core with ports, in small packages | B. One app in folders | C. Separate services |
|---|---|---|---|
| Change one part alone | Yes, and it is checked | Only by agreement | Yes |
| Runs without a server | Yes | No | No |
| Tests without a disk, a network or an AI | Yes | Some | Few |
| Places to add a method | Four: `Api`, the core, its route and `http-api.ts` | One or two | Many |
| Complexity | Medium | Low at first, then high | High |

**A. Core with ports.** For: the parts can be tested, replaced and read one at a time. Against: a new feature touches several folders.

**B. Folders.** For: the least to set up. Against: nothing stops a screen from reading a file, and after a year they do.

**C. Services.** For: strong walls. Against: many programs to start and stop inside an app for one person.

## Trade-off analysis

Four places for one new method is the price of screens that work the same over HTTP and without it. The compiler notices when the core or `http-api.ts` lacks it, and a test that calls every method through the real server notices when the route does.

## Consequences

- Easier: the preview shows the real screens with the real core, so it can't drift away from the app.
- Easier: the study rules are tested with plain values, in milliseconds.
- Harder: small features cross more folders than they would in one app.
- To look at again if a package gets so small that it only passes calls on.

## Action items

1. [x] Refuse other imports between parts, between tabs and between connections
2. [x] Refuse imports that go in a circle, and code that nothing uses
3. [x] Run these checks for every push
