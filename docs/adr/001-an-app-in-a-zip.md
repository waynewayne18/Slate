# ADR-001: An app in a zip, on the student's own computer

**Status:** Accepted\
**Date:** 2026-12-25\
**Deciders:** The maintainer

## Context

Snow Study began as one student's tool, and other people should be able to use it. The wish was an app that is downloaded as a zip, "with no compromises". These things pull on the choice:

- People should be able to use the AI plan they already pay for (see [ADR-002](002-everyone-brings-their-own-ai.md)).
- Lecture notes are private, and often belong to a university.
- There is no money for servers, and nobody to look after them.
- The people it is for study many subjects, so it can't expect them to use a terminal.

## Decision

Everything runs on the student's own computer. The desktop app is made with Electron and holds two programs: a window with the screens, and Snow Study's server in a process of its own, so that reading a long PDF never freezes the window. `npm start` runs the same server without the window, for people who work on the code.

GitHub makes a zip for each kind of computer and opens each one there before it can become a download. The zips have no paid certificate at first.

## Options considered

| | A. Desktop app (Electron) | B. Desktop app (Tauri) | C. Website | D. Local server and a browser |
|---|---|---|---|---|
| Needed first | Nothing | Nothing | Nothing | Node.js and a terminal |
| People's own AI plans | Yes | Yes | No: the plan sign-ins used here are for apps on the person's own computer | Yes |
| Where the notes are | On their computer | On their computer | On our server | On their computer |
| Cost to run | None | None | Hosting, accounts, support | None |
| Looks the same everywhere | Yes, it brings its own browser | Not quite, it uses each system's browser | Nearly | Nearly |
| Size of the zip | About 130 MB | Smaller, but it still needs Node | None | Small |
| Complexity | Medium | High: a second language, and Node beside it | High | Low |

**A. Electron.** For: one language, one look, nothing to install. Against: large, and the browser inside has to be kept up to date.

**B. Tauri.** For: a smaller download. Against: Rust as well as TypeScript, and three browsers to test the pixel art and fonts in.

**C. Website.** For: works on a phone, with no warnings to click through. Against: we would hold other people's notes and pay for it, and they couldn't use the plan they have.

**D. Local server.** For: the simplest to make. Against: it leaves out everyone who doesn't use a terminal.

## Trade-off analysis

The choice came down to the zip's size against everything else. A download of 130 MB is a one-time cost. Notes on someone else's server, a bill, or a terminal would be there every day. Between A and B, the saving is smaller than it looks, because the server would need Node beside it.

Up to version 1.7.1 the zip was 200 MB, because GitHub's Copilot program was in it for everyone. Now the app downloads that program from npm when someone chooses Copilot, and checks it against the fingerprint in `package-lock.json`.

## Consequences

- Easier: privacy, starting out, and running costs of nothing.
- Easier: one place to look when something is wrong, because no other version of the app is running somewhere else.
- Harder: the first start. A Mac and Windows both warn about an app without a paid certificate, so each zip has a page that says what to press.
- Harder: updates. People have to fetch a new zip.
- Not possible: using one topic on two computers at once, or on a phone.
- To look at again if many people use it: certificates (Apple asks $99 a year) and updates that install themselves.

## Action items

1. [x] Make a zip for each kind of computer, and check what is in it
2. [x] Open the Linux zip and check that it reads a PDF, makes one and closes cleanly
3. [ ] Do the same on a Mac and on Windows, which the Downloads workflow does
4. [ ] Decide about certificates once there are people who ask for them
