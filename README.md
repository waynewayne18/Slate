# Snow Study

Snow Study is a personal tutor that fits the way you study. Give it a PDF, a Word file, a PowerPoint or even a photo of a whiteboard. It turns them into flashcards, exam questions, revision notes and practice tests for any subject. Then it marks your answers and brings back what you find hard until you know it.

Snow Study is in beta. Honest feedback helps to improve it, so press Contact on the first page or open an issue here.

The website is [snowstudy.app](https://snowstudy.app), with help and downloads for Windows, Mac and Linux.

It runs on your own computer with an AI you already have. That can be ChatGPT, GitHub Copilot or an account with a company such as Anthropic, Google or Moonshot AI.

![Snow Study's first page. A box takes pasted notes and dropped files. Below it are a folder and five topics, each with a pixel creature that turns from blue to pink as the topic is learned.](docs/images/home.png)

| A written answer and its marks | Notes, with Perry the tutor beside them |
|---|---|
| ![A question about a graph, a student's answer, four of five hearts and the points of the mark scheme with a reason for each mark.](docs/images/smart-question.png) | ![Revision notes with an example and a fact marked as added, not in your material, with a link to its source. A chat beside them answers a question.](docs/images/revise.png) |

The pictures show sample topics.

## What it does

- **Topics.** Paste your notes or drop in PDFs, Word files, slides, pictures and code. They stay in the topic and open inside Snow Study to read and search. Each topic keeps its own material, questions, marks and chat. Say what a topic is for, such as final year coursework. Your AI goes by that. If you don't and it can't tell, it asks you once and you can skip that. Put topics in folders to keep a year or a module together.
- **Smart questions.** Flashcards that teach what the next questions ask, the questions, then some from earlier cycles. The revision notes open over any question. You choose how many questions a session has. Snow Study picks them from the topic's saved questions, starting with those you haven't had. A new topic has about three on each concept. Once you've had most of them it offers to add more. Close Snow Study at any point and it carries on from the same step.
- **What you know.** Pick a topic or one part of it and write down everything you remember. Your AI compares it with your material and shows what is missing or mixed up. Your next smart questions begin with those gaps, with easier questions where something is missing and harder ones where you're solid. If you disagree with it you can change what it says.
- **Quickfire.** Endless questions on what you've covered or on the whole topic. Each is marked at once. What you struggle with comes up more often.
- **Flashcards.** Turn a card and say whether you knew it. At the end you go over the ones you missed. Search them, change them, write your own or download them for Anki, Quizlet or Excel. Press Add flashcards or Add questions whenever you want more, on the whole topic or one part of it. Snow Study tells you first that this uses more tokens.
- **A bar on the right.** Move the mouse to the right edge in any of these tabs or in a test to go straight to any question or card. Press Refresh there to start again in a new order, with new ones included. Lock the bar to keep it open.
- **Revise.** The whole topic explained in plain words, to read in Snow Study or download as a PDF. Each concept starts with its main idea and hard ones get examples, steps, tables or a drawing. Press Write again to have all of it or one section written afresh. Anything that isn't from your own material is labelled, with a link to its source where there is one. Perry the tutor is beside the notes and explains things and writes more questions and flashcards if you ask.
- **Test.** A university-style paper on the whole topic. The timer is optional.
- **Timer.** Set 30 minutes or an hour or any length you like. Or use the stopwatch. A small clock stays at the top right of every page and the time you study is kept with the topic. The stopwatch pauses when you've been away for five minutes, unless you turn that off.
- **Progress.** What you've covered, your marks and what to work on first.
- **snow.md.** A page of instructions for your AI, such as your course or how detailed you want the questions. Press Customise your agent directly to change what a topic already has, such as every question in more detail. Snow Study checks both against [its guidelines](packages/shared/src/guidelines.ts).
- **An agent that adapts.** Give questions, flashcards and notes a thumbs up or down. Your AI goes by that when it writes more and adds what it learned to snow.md, where you can undo it. It can also read new questions a second time and repair the weak ones, which uses more tokens. You can turn each of these on or off in Settings.
- **Minigames.** Pong, Snake and a dinosaur run in the colours you chose. You can play for 10 minutes a day and 5 more for every half hour of studying with the timer.

## Get it

1. Download the zip for your computer from [Releases](https://github.com/waynewayne18/SnowStudy/releases). If there isn't one yet, [run Snow Study from its code](#run-it-from-the-code).

   | Computer | Zip |
   |---|---|
   | Mac with an Apple chip (M1 or later) | `Snow-Study-…-mac-arm64.zip` |
   | Mac with an Intel chip | `Snow-Study-…-mac-x64.zip` |
   | Windows 10 or later | `Snow-Study-…-windows-x64.zip` |
   | Linux | `Snow-Study-…-linux-x64.zip` |

2. Unzip it and open Snow Study. There is nothing else to install. Your computer warns you the first time because Snow Study has no paid certificate from Apple or Microsoft. `README.txt` in the zip says what to press.
3. Choose your AI on the Your AI page.

To tell a friend about Snow Study, press Share on the first page. It gives you the link to the downloads.

To get a new version later, press Look now under Updates in Settings. Put the new app where the old one is. Your topics are kept in another folder so they stay.

Snow Study was called Slate up to version 1.7.1. It finds the topics you made then by itself and you can delete the old app.

A copy from the Microsoft Store updates by itself. The first time it opens, it copies the topics of a zip you used before. Uninstalling it deletes its data folder so copy that first if you want to keep your work.

## Choose an AI

If you don't pay for an AI yet, start with OpenRouter or GitHub Copilot. The Your AI page shows each step.

| | What you need | What it costs |
|---|---|---|
| ChatGPT | A Plus or Pro plan. You sign in on OpenAI's own page. | It counts towards your plan's limits. |
| OpenRouter (has free models) | An [OpenRouter](https://openrouter.ai) account, which reaches the models of many companies. You sign in on OpenRouter's own page. | Nothing for the free models, which allow [50 requests a day](https://openrouter.ai/pricing) and may learn from what you send. For the paid ones you add credit at OpenRouter. |
| GitHub Copilot (has a free plan) | A GitHub account with [Copilot Free](https://docs.github.com/en/copilot/get-started/plans) or a larger plan, which is also [free for students](https://docs.github.com/en/copilot/how-tos/copilot-on-github/set-up-copilot/enable-copilot/set-up-for-students). The first time, Snow Study downloads GitHub's own program for this, which is about 120 MB. Then you sign in on GitHub's page. | It counts towards your monthly allowance, which is small on the free plans. |
| Claude, with an API key | A key from the [Claude Console](https://platform.claude.com/settings/keys). | You pay Anthropic for what you use. In our test, preparing 2,000 words of notes took about $1.10 with Claude Sonnet 5.6. Claude Opus 5.6 costs about twice as much and Claude Haiku 5.5 much less. A written answer then costs 2 cents or less. |
| Gemini, with an API key | A key from [Google AI Studio](https://aistudio.google.com/apikey). Google's [terms](https://ai.google.dev/gemini-api/terms) want you to be 18 or over and to turn on billing for the key in the UK, the EEA and Switzerland. | You pay Google for what you use. |
| Kimi, with an API key | A key from the [Kimi platform](https://platform.kimi.ai/console/api-keys). | You pay Moonshot AI for what you use. |
| OpenAI, with an API key | A key from the [OpenAI platform](https://platform.openai.com/api-keys). | You pay OpenAI for what you use. |
| DeepSeek, with an API key | A key from the [DeepSeek platform](https://platform.deepseek.com/api_keys). | You pay DeepSeek for what you use. |

The notes get linked facts from the web with ChatGPT and Claude only. Snow Study can't search the web with the others.

A Gemini plan such as AI Pro doesn't work because Google [doesn't let other apps use it](https://github.com/google-gemini/gemini-cli/blob/main/docs/resources/faq.md). A Kimi membership covers only Kimi's own apps and coding tools.

The downloads don't offer a Claude plan. Snow Study can use the Claude Code that is signed in on your computer but Anthropic hasn't confirmed that an app shared with others may do that. It is there for a copy you run or build for yourself, [as shown below](#run-it-from-the-code).

Snow Study isn't made or endorsed by any of these companies.

## Where your work goes

Everything Snow Study makes stays in one folder on your computer. In the app, choose File, then Open Snow Study's data folder. Copy the folder to back it up.

```
topics/<topic>/                                 material, flashcards, notes, sessions, answers, study time and chat
questions/<topic>/<category>/<concept>.json     the question bank
folders.json                                    the names of your folders
snow.md, snow-md.json, feedback.json            your instructions for the AI, and your ratings
perry.json                                      when you last read notes or flashcards
settings.json
secrets.json, copilot/                          your keys and sign-ins: never share these
trash/                                          topics you deleted, until you remove them yourself
```

Only two things leave your computer by themselves:

- Your material, your answers, your snow.md, some of your ratings and what you ask Perry go to the AI you chose, under that company's terms.
- When a question needs a photo, a short search phrase goes to Wikimedia Commons and the photo comes from there.

Snow Study can also ask GitHub for the number of its newest version. It does that when you press Look now in Settings or each time it opens if you turn that on there. If you choose GitHub Copilot it downloads GitHub's program from npm, which GitHub runs.

Snow Study has no accounts, no server of its own and no tracking. [PRIVACY.md](PRIVACY.md) has the details.

## Good to know

- An AI can be wrong, in what it writes and in how it marks. You see the mark scheme and a reason for each mark so you can judge for yourself.
- If an AI writes something harmful or offensive, press Report it. It is under Perry's replies, under a thumbs down and on the Your AI page. It opens a form on GitHub that anyone can read.
- A scanned PDF has no text in it. Add its pages as pictures instead.
- A file can be up to 50 MB.
- The PDF of your notes can't show Chinese, Japanese, Korean and some other scripts. It puts a box there and says so. Snow Study itself shows them.

## Run it from the code

You need [Node.js](https://nodejs.org) 22.18 or later.

```sh
git clone https://github.com/waynewayne18/SnowStudy.git
cd SnowStudy
npm install
npm start          # then open http://127.0.0.1:4310
```

To use your own Claude plan, install [Claude Code](https://code.claude.com/docs/en/setup), sign in to it and start Snow Study with `SNOW_CLAUDE_CODE=1`. Then choose Claude Code on the Your AI page.

```sh
SNOW_CLAUDE_CODE=1 npm start                               # Mac and Linux
$env:SNOW_CLAUDE_CODE = "1"; npm start                     # Windows PowerShell
npm run package -w @snow/desktop -- --claude-code          # or make an app of it, for yourself only
```

`PORT` changes the address. `SNOW_DATA` changes the folder for your work, which is otherwise `data/` in this one. Git ignores it.

If other people are logged in to the same computer, use the app instead. With `npm start` they can open Snow Study's address too.

## How the code is organised

An arrow means that one part uses another. All of them also use `packages/shared`. `npm run lint` refuses every other import between parts so a change can't reach further than you expect.

```mermaid
flowchart LR
  desktop[apps/desktop] --> server[apps/server]
  server --> core[packages/core]
  core --> engine[packages/engine]
  web[apps/web] --> engine
  preview[apps/preview] --> web
  preview --> core
  preview --> engine
```

| Part | What it does |
|---|---|
| `packages/shared` | What a topic, a question or a session looks like and `Api`, the one list of everything the screens can ask for. |
| `packages/engine` | The study rules: cycles, quickfire, tests, mastery. It touches no files, no network and no AI. |
| `packages/core` | The whole app without screens. It says what it needs from outside in `ports.ts`. |
| `apps/server` | Fills those needs on a real computer: files, uploads, PDFs, AI connections and HTTP. |
| `apps/web` | The screens, with a folder for each tab. They reach the core only through `Api`. |
| `apps/desktop` | Puts the server and the screens in one app and makes the zips. |
| `apps/preview` | Every screen with sample topics and a pretend AI, in a browser. |

| To change this | Look here |
|---|---|
| Add a tab | A new folder in `apps/web/src/features` and a line in `tabs.ts` |
| Add a minigame | A new file in `apps/web/src/features/games` and its name in `index.tsx` |
| Add an AI | A new folder in `apps/server/src/connections` and a line in its `index.ts` |
| How material is shown | `apps/web/src/features/material/reader` |
| Read another kind of file | `apps/server/src/uploads` and the list in `packages/shared/src/uploads.ts` |
| What the AI is told | `packages/core/src/content/prompts.ts`, and `marker.ts` and `tutor.ts` in `packages/core/src/study` |
| What students may ask of the AI | `packages/shared/src/guidelines.ts` and `packages/core/src/customise` |
| How a session, quickfire or a test is put together | `packages/engine/src` |
| Type, spacing, black and white | `apps/web/src/styles/tokens.css` |
| The pairs of colours | `apps/web/src/styles/palettes.css` and `Colors` in `packages/shared/src/domain.ts` |
| Creatures and icons | `apps/web/src/art` |

The reasons behind the main choices are in [docs/adr](docs/adr).

## Work on it

```sh
npm run dev                          # server and screens, at http://127.0.0.1:4311
npm run dev -w @snow/preview        # every screen without an AI, at http://127.0.0.1:4400
npm run start -w @snow/desktop      # the app, straight from the code
npm run check                        # types, lint and tests: GitHub runs these on Linux, Mac and Windows
npm run try-ai -w @snow/server      # a short topic made and marked with your own Claude Code
```

To make a zip for the computer you're on and to open it and check that it works:

```sh
npm run package -w @snow/desktop
npm run check-start -w @snow/desktop
```

To release a version, set its number in `apps/desktop/package.json`, then run the Downloads workflow on GitHub. It makes all the zips, opens each on its own kind of computer and puts them in a draft release that only maintainers see. Publish the draft when you're happy with it.

For the Microsoft Store, run the Microsoft Store workflow. It makes the package, installs it on a Windows computer, checks it and puts it in a draft release of its own. Upload that file in Partner Center and leave the draft as it is. The names the Store knows Snow Study by are in `apps/desktop/src/store.ts`.

## Licence

[MIT](LICENSE)
