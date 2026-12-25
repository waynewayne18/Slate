# Study app

A retro study app that runs on your own computer. Give it your notes and it writes flashcards, questions, revision notes and tests, then marks your answers with Claude.

## Start it

You need [Node.js 22](https://nodejs.org) or later.

```sh
npm install
npm start        # then open http://localhost:4310
```

Connect Claude in one of two ways, chosen in Settings:

- **Your Claude subscription.** Install [Claude Code](https://code.claude.com/docs), run `claude` in a terminal and sign in once. Usage counts towards your plan's limits. This is for your own use on your own computer: [Anthropic's terms](https://code.claude.com/docs/en/legal-and-compliance) don't let an app offer Claude sign-in to other people.
- **An API key** from the [Claude Console](https://platform.claude.com). It is saved in `data/secrets.json` on your computer and never sent to the browser.

## Where your work is kept

Everything is in `data/`, which Git ignores. Copy that folder to back it up.

```
data/topics/<topic>/                             material, cards, notes, sessions, answers, chat
data/questions/<topic>/<category>/<concept>.json the question bank
```

## How the code is organised

| Folder | Job | May depend on |
|---|---|---|
| `packages/shared` | The shape of every stored and sent object | nothing |
| `packages/engine` | Study rules: cycles, quickfire weighting, tests, progress. No files, network or Claude | `shared` |
| `apps/server` | Files, reading uploads, talking to Claude, HTTP | `shared`, `engine` |
| `apps/web` | The screens | `shared`, `engine` (types only) |

Common changes:

- **New tab:** add a file in `apps/web/src/features` and one line in `tabs.tsx`.
- **New look:** add a file in `apps/web/src/skins` and change its import in `main.tsx`.
- **New file type:** add a reader in `apps/server/src/ingest/index.ts`.
- **Different AI connection:** implement `AiProvider` in `apps/server/src/ai`.
- **Different prompts:** `apps/server/src/content/prompts.ts`.

The reasons behind the main choices are in [`docs/adr`](docs/adr).

## Develop

```sh
npm run dev        # server and screens, reloading as you edit
npm test
npm run typecheck
```
