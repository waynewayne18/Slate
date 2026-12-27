# ADR-007: Credits from a server of its own

**Status:** Proposed. It is built and switched off until payments go live\
**Date:** 2026-12-27\
**Deciders:** The maintainer

## Context

[ADR-002](002-everyone-brings-their-own-ai.md) has every student bring an AI of their own. Some have none and don't want to open an account with an AI company or put $5 into one. They would rather pay a little inside Snow Study.

That needs things Snow Study has never had: a key that belongs to us, a place that keeps balances and a way to take money. None of them can be in an app that anyone can open up and read.

## Decision

- Snow Study credits are one more connection, in `apps/server/src/connections/snow-credits`. The core and the tabs treat it like any other. Nothing else changes for people with their own AI.
- The key, the balances and the payments are on a server with a repository of its own. The app only knows its few addresses.
- A build offers credits only if it is given that server's address with `--credits-server`. Without one the connection isn't there. The released downloads are built without.
- There is no sign-in. The app makes a long random code before the first payment and keeps it where the keys are. The code is the account, so the server never learns a name or an email address from us.
- Paying happens on Stripe's page in the student's own browser. Snow Study never sees a card.
- The app says how hard to think, not which model to use. So the server can change the model without a new version of the app.
- Each request has an id. If the connection breaks off, the app asks again with the same id and gets the same reply without paying twice.

## Options considered

| | A. Credits from our own server | B. Selling keys or tokens | C. Only people's own AI |
|---|---|---|---|
| Allowed by the AI companies | Yes, as an app that uses their AI | No, that is reselling | Yes |
| Works without an account elsewhere | Yes | Yes | No |
| We hold money, balances and a key | Yes | Yes | No |
| Study material passes through us | Yes | No | No |
| Costs to run | A small server, all the time | A small server | None |

We chose A next to C. People who bring their own AI lose nothing.

## Consequences

- Material that is studied with credits passes through our server on its way to the AI. The server doesn't write it down. The privacy page has to say so in every version that offers credits.
- Somebody who loses their code loses their credits, because nobody can look it up. The app shows the code on request and says so there.
- The two repositories agree on a small protocol, written down in the server's `docs/api.md`. `apps/server/test/snow-credits.test.ts` holds the app to it.
- If the server is down, only people with credits notice.
