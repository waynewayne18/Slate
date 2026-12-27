# ADR-004: Plain files instead of a database

**Status:** Accepted\
**Date:** 2026-12-25\
**Deciders:** The maintainer

## Context

Each topic keeps its own material and progress, and questions were asked for in a folder for each topic with a folder for each category in it. One person uses a copy of Snow Study. A topic holds hundreds of questions, not millions.

## Decision

Snow Study keeps JSON files in one folder.

- Questions are in `questions/<topic>/<category>/<concept>.json`, and the rest of a topic in `topics/<topic>/`.
- Every file is checked against its schema when it is read.
- A file is replaced in one step, so a crash leaves the old one or the new one and never half of one.
- Answers and chat are files that only grow, with one line for each entry. A line that was cut short is left out, and the ones before it are safe.
- Deleting a topic moves it to `trash/`.
- Only this user can read the folder, and a path or a link can't lead out of it.

## Options considered

| | A. JSON files | B. SQLite | C. The browser's own storage |
|---|---|---|---|
| Questions in folders, as asked | Yes | No | No |
| Read, fix or share by hand | With any text editor | With a tool | No |
| Back up | Copy a folder | Copy a file while Snow Study is closed | Hard |
| Speed with thousands of questions | Fine | Better | Fine |
| Speed with millions | Poor | Good | Poor |
| Complexity | Low, but safe saving is our own work | Medium | Low |

**A. JSON files.** For: people can see and keep what they made. Against: every question about the data means reading whole files.

**B. SQLite.** For: transactions and quick searches. Against: it hides the questions from the person they were made for, and the preview, which is only a web page, would need something else.

**C. Browser storage.** For: no files at all. Against: clearing the browser's data would take months of work with it.

## Trade-off analysis

SQLite would have made saving safer for less code. Files won because the folders were asked for, and because someone's own study material should outlive the app that made it. The risky part, replacing and adding to files, is small, sits in one folder and has its own tests.

## Consequences

- Easier: backing up, moving to another computer, and mending a bad question by hand.
- Harder: two copies of Snow Study mustn't use the same folder at once. The desktop app only opens once.
- Only `apps/server/src/storage` saves a student's work on the disk, and only `packages/core/src/storage` knows the file names. A database could take their place without a change to the study rules or the screens.
- To look at again if a topic takes long to open.

## Action items

1. [x] Check each file as it is read
2. [x] Test changes that fail, paths and links that lead out, and names in any alphabet
