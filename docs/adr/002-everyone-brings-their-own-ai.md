# ADR-002: Everyone brings their own AI

**Status:** Accepted\
**Date:** 2026-12-25\
**Changed:** 2026-12-27, with more companies. [ADR-007](007-credits-from-a-server-of-its-own.md) adds credits for people without an AI of their own\
**Deciders:** The maintainer

## Context

Snow Study needs an AI to write its content and mark written answers. Somebody has to pay for that, and each AI company decides how an app may reach it. This is what they said on the date above:

- **OpenAI** lets an open-source app that runs on the person's computer use their ChatGPT plan, after they sign in on OpenAI's page ([documentation](https://developers.openai.com/siwc/token-sharing-open-source)). The plan has to be Plus or Pro.
- **GitHub** makes a [Copilot SDK](https://github.com/microsoft/copilot-sdk) for other apps. It works with every Copilot plan, including the [free one for students](https://docs.github.com/en/copilot/get-started/plans).
- **Anthropic** asks developers to use API keys. It doesn't let other apps offer a Claude sign-in, or send their users' requests through a Claude plan ([legal and compliance](https://code.claude.com/docs/en/legal-and-compliance)). A person may sign in to an unmodified Claude Code with their own plan. Whether an app that is shared with others may then run that Claude Code isn't clear, and Anthropic's support couldn't confirm it when asked.

On 2026-12-27 we looked at more of them:

- **Google** calls it [a violation of its terms](https://github.com/google-gemini/gemini-cli/blob/main/docs/resources/faq.md) when other software uses the sign-in of its own Gemini program. An API key is allowed. Its [terms](https://ai.google.dev/gemini-api/terms) want an app for people in the UK, the EEA and Switzerland to use only the paid services, so Settings asks for billing to be turned on there.
- **Moonshot AI** makes [API keys](https://platform.kimi.ai/docs/api/chat) for Kimi. The keys that come with a Kimi membership are for coding tools.
- **OpenAI** and **DeepSeek** sell API keys too.
- **OpenRouter** passes requests on to the models of many companies. It has [a sign-in for other apps](https://openrouter.ai/docs/guides/overview/auth/oauth), which needs no registration, and the student pays from credit of their own.

## Decision

Each person connects an account of their own, by the way that company offers. Snow Study never pays for anyone and never passes anyone's requests on, unless they chose to buy credits.

- The downloads offer ChatGPT, GitHub Copilot, OpenRouter, and API keys for Claude, Gemini, Kimi, OpenAI and DeepSeek.
- GitHub's Copilot program isn't in the downloads. Snow Study fetches it, unchanged, when someone chooses Copilot.
- Claude Code is off unless someone switches it on in a copy they run or build for themselves. Its code isn't in the shared zips at all, a check makes sure of that, and a zip that has it says `personal` in its name.
- Gemini, Kimi, OpenAI, DeepSeek and OpenRouter take the same kind of request, so they share the folder `chat-completions`. `companies.ts` holds what differs between them. The models come from each company's own list.
- Every way is a `Connection` in a folder of its own under `apps/server/src/connections`. The rest of Snow Study only sees `AiProvider`, which has two methods.

## Options considered

| | A. Each person's own account | B. One key that we pay for | C. Linked billing | D. A model on the computer |
|---|---|---|---|---|
| Cost to the student | None on top of a plan, or a few dollars a topic with a key | None | What they use | None |
| Cost to us | None | Every request | A server and a review by Anthropic | None |
| Allowed | Yes | Yes | Yes | Yes |
| Uses a plan they have | ChatGPT and Copilot | No | No, it can't use Pro or Max | No |
| Quality of the marking | High | High | High | Depends on the computer, and often too low |
| Complexity | Three ways to look after | Low, but a key inside an app gets stolen | High | High |

**A. Own account.** For: fair, private and free to run. Against: people have to sign in first, and marks differ a little between AIs.

**B. Our key.** For: nothing to set up. Against: we can't pay for strangers, and a key in a download can be taken out of it.

**C. [Linked billing](https://platform.claude.com/docs/en/manage-claude/oauth-apps/overview).** For: a proper sign-in with Claude. Against: it needs a server of our own, which [ADR-001](001-an-app-in-a-zip.md) decided against.

**D. Local model.** For: works offline and keeps everything on the computer. Against: a student's laptop can't run a model that marks a ten-mark answer well.

## Trade-off analysis

Leaving Claude plans out of the shared download disappoints people who have one. The other choice was to risk it: if Anthropic said no later, every copy that people had downloaded would stop working, and their accounts could be affected. A key works today. If the answer is yes one day, the connection is already written, and only the build has to include it.

## Consequences

- Easier: adding an AI. A company that takes "chat completions" requests is one entry in `companies.ts`. Any other is one folder and one line. No screen changes.
- Easier: leaving. Keys and sign-ins stay on the computer, in files that only that user can read.
- Harder: these companies can change their rules or their programs. Each connection is tested against a stand-in, which can't notice such a change.
- Missing: only ChatGPT and Claude search the web for the notes. The others would each need a way of their own.
- To look at again: Claude Code in the shared download, if Anthropic says yes in writing. A local model, when ordinary laptops can run a good one.

## Action items

1. [x] ChatGPT, Copilot and Claude API key, each with its own tests
2. [x] Keep Claude Code out of the shared zips, and check it
3. [ ] Try each one with a real account
4. [ ] Ask Anthropic again, and write the answer here
