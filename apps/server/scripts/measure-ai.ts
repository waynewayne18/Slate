/**
 * Measures what each thing Snow Study does takes in tokens, with the Claude Code signed in on this computer. Prices are worked out from this.
 * Each run is a model and how much material, such as haiku:short or sonnet:long. With chat- in front, the same is asked in one long conversation instead.
 * Usage: npm run measure-ai -w @snow/server -- <folder for the results> <run>...
 */
import { appendFileSync, chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import type { Question } from "@snow/shared";
import { createSnow, MemoryFiles, type AiProvider, type Connections } from "@snow/core";
import { findClaude, signInStatus, terminalFolders } from "../src/connections/claude-code/program.ts";
import { ClaudeCode } from "../src/connections/claude-code/provider.ts";

const MODELS: Record<string, string> = { haiku: "claude-haiku-5-5", sonnet: "claude-sonnet-5-6", opus: "claude-opus-5-6" };
const [outArg, ...runs] = process.argv.slice(2), out = resolve(outArg!), log = join(out, "usage.jsonl"), tee = join(out, "tee.mjs");
mkdirSync(out, { recursive: true });
// The sample topics of the preview serve as material. They were written for Snow Study.
const { samples, databases } = await import("../../preview/src/samples/index.ts" as string), { sourceText } = await import("../../preview/src/sample.ts" as string);
const networks = samples[0].categories, text = (categories: unknown[]) => categories.map(sourceText).join("\n\n\n");
/** Dollars for a million tokens: new to it, read again, and written. https://platform.claude.com/docs/en/about-claude/pricing */
const PRICES: Record<string, [number, number, number]> = { haiku: [0.125, 0.01, 0.5], sonnet: [2.5, 0.1, 10], opus: [5, 0.2, 20] };
const MATERIAL: Record<string, string> = { short: text([networks[2]]), medium: text(networks), long: text([...samples, databases].flatMap((s: { categories: unknown[] }) => s.categories)) };

/** How many times the chat is asked for ten questions. */
const ROUNDS = 3;

/** Another program can stand in for Claude Code, to try this script without an AI. */
const program = process.env.SNOW_CLAUDE ?? await findClaude(terminalFolders);
if (!program) throw new Error("No Claude Code here");
if (!process.env.SNOW_CLAUDE && !(await signInStatus(program)).loggedIn) throw new Error("Claude Code isn't signed in");
// Passes everything on to Claude Code, and keeps what each reply says it used.
writeFileSync(tee, `#!${process.execPath}
import { spawn } from "node:child_process"; import { appendFileSync, readFileSync } from "node:fs"; import { createInterface } from "node:readline";
const began = Date.now(), child = spawn(${JSON.stringify(program)}, process.argv.slice(2), { stdio: ["inherit", "pipe", "inherit"] });
const system = readFileSync("system.txt", "utf8"), args = process.argv, effort = args[args.indexOf("--effort") + 1];
const ended = new Promise((done) => child.on("close", done));
for await (const line of createInterface({ input: child.stdout })) {
  process.stdout.write(line + "\\n");
  let m; try { m = JSON.parse(line); } catch { continue; }
  if (m.type === "result") appendFileSync(${JSON.stringify(log)}, JSON.stringify({ run: process.env.MEASURE_RUN, job: process.env.MEASURE_JOB || system.split(".")[0], effort, systemLetters: system.length, usage: m.usage, usd: m.total_cost_usd, models: m.modelUsage, turns: m.num_turns, seconds: Math.round((Date.now() - began) / 1000), error: m.is_error ? String(m.result).slice(0, 200) : undefined }) + "\\n");
}
process.exit((await ended) ?? 1);
`);
chmodSync(tee, 0o755);

const stop = new AbortController(), running = new Set<Promise<unknown>>();
for (const run of runs) {
  const [who = "", size = ""] = run.split(":"), chat = who.startsWith("chat-"), model = MODELS[who.replace("chat-", "")]!, material = MATERIAL[size]!;
  process.env.MEASURE_RUN = run; process.env.MEASURE_JOB = "";
  const ai: AiProvider = new ClaudeCode({ program: tee, model, stop: stop.signal, running }), began = Date.now();
  try { await (chat ? likeAChat(ai, material) : likeTheApp(run, ai, material)); } catch (error) { console.log(`${run} FAILED: ${error instanceof Error ? error.stack : String(error)}`); process.exitCode = 1; }
  console.log(`\n${run}: ${material.split(/\s+/).length} words, ${material.length} letters, ${Math.round((Date.now() - began) / 1000)} s`);
  report(run);
  if (process.exitCode) break;
}

/** Everything a student would do with a topic: prepare it, start a session of ten questions, hand in four written answers and ask Perry twice. */
async function likeTheApp(run: string, ai: AiProvider, material: string): Promise<void> {
  const files = new MemoryFiles(), info = { id: "x", name: "x", about: "", setup: "installed", ready: true, detail: "", models: [] };
  const connections = { list: async () => [info], connect: async () => ({}), disconnect: async () => {}, open: async () => ai } as unknown as Connections;
  const snow = createSnow({ files, connections, version: "0.0.0", findImage: async () => undefined, findRelease: async () => undefined, makePdf: async () => new Uint8Array(), readUpload: async () => ({ text: "", type: "" }) });
  const { id } = await snow.createTopic("Lecture notes");
  await snow.addText(id, material);
  await snow.doubt(id);
  await snow.build(id);
  for (;;) {
    const { build } = await snow.topic(id);
    if (build.state === "failed") throw new Error(build.error);
    if (build.state === "done") break;
    await wait(500);
  }
  const questions: Question[] = [];
  const walk = async (folder: string): Promise<void> => { for (const name of await files.list(folder)) if (name.endsWith(".json")) questions.push(...JSON.parse((await files.read(`${folder}/${name}`))!) as Question[]); else await walk(`${folder}/${name}`); };
  await walk(`questions/${id}`);
  const cards = await snow.cards(id), notes = await snow.notes(id), { outline, gaps } = await snow.topic(id);
  const words = (value: unknown) => JSON.stringify(value).split(/\s+/).length;
  const made = {
    categories: outline.categories.length, concepts: outline.categories.flatMap((c) => c.concepts).length, questions: questions.length, written: questions.filter((q) => q.type === "written").length, drawings: questions.filter((q) => q.figure).length,
    conceptsWithout: gaps.length, cards: cards.length, noteSections: notes.length, noteWords: words(notes.map((n) => n.blocks.map((b) => ("items" in b ? b.items : "rows" in b ? b.rows : "text" in b ? b.text : b.alt)))), links: notes.flatMap((n) => [...n.blocks, ...n.related]).filter((b) => "sourceUrl" in b && b.sourceUrl).length,
  };
  writeFileSync(join(out, `${run.replace(":", "-")}.json`), JSON.stringify({ made, outline, questions, cards, notes }, null, 1));
  const session = await snow.startSession(id, "smart", { questions: 10 });
  const marks: string[] = [];
  const written = questions.filter((q) => q.type === "written").slice(0, 4);
  for (const [i, q] of written.entries()) {
    if (q.type !== "written") continue;
    const half = q.markScheme.slice(0, Math.ceil(q.markScheme.length / 2)).map((p) => p.point).join(". "), full = i % 2 === 0;
    const { awarded, max } = await snow.answerQuickfire(id, q.id, full ? q.modelAnswer : half) as unknown as { awarded: number; max: number };
    marks.push(`${awarded}/${max} for ${full ? "the model answer" : "half of the points"}`);
  }
  for (const ask of ["Explain the hardest idea in this topic more simply, with one example.", "I still don't get it. Can you say it another way?"]) await snow.ask(id, ask);
  appendFileSync(join(out, "made.jsonl"), `${JSON.stringify({ run, words: material.split(/\s+/).length, letters: material.length, ...made, sessionQuestions: session.steps.filter((s) => s.kind === "question").length, marks })}\n`);
  console.log(JSON.stringify({ run, ...made, marks }));
  // A few to judge the quality by.
  for (let i = 0; i < 5; i++) { const q = questions[Math.floor((i * questions.length) / 5)]; if (q) console.log(`Q${i + 1} [${q.type} ${q.marks} ${q.difficulty}] ${q.prompt} => ${q.type === "mcq" ? `RIGHT: ${q.options[q.answerIndex]} WRONG: ${q.options.filter((_, n) => n !== q.answerIndex).join(" / ")}` : q.markScheme.map((point) => `${point.point} (${point.marks})`).join("; ")}`); }
  for (const card of cards.slice(0, 3)) console.log(`CARD ${card.front} => ${card.back}`);
}

/** The same in a chat that has all of it in one conversation, as with any chatbot. Nothing that was said before is reused here, so report() also works out what it would cost if all of it were. */
async function likeAChat(ai: AiProvider, material: string): Promise<void> {
  let past = `Here are my lecture notes:\n\n${material}`;
  const say = async (job: string, text: string) => {
    process.env.MEASURE_JOB = `chat: ${job}`;
    const reply = await ai.text({ system: "You are a helpful assistant.", material: past, prompt: text });
    past += `\n\nMe: ${text}\n\nYou: ${reply}`;
    return reply;
  };
  await say("notes", "Write me revision notes on all of this, easy to follow but complete.");
  await say("flashcards", "Make flashcards on everything in these notes. Give a question and a short answer for each.");
  for (let round = 1; round <= ROUNDS; round++) {
    await say("questions", `Now write me 10 exam questions on them that you haven't asked yet, 5 multiple choice and 5 written, numbered 1 to 10. Don't give the answers away.`);
    await say("marking", "My answers to the multiple choice questions are 1 A, 2 B, 3 C, 4 A and 5 D. Mark them and explain the ones I got wrong.");
    for (const n of [6, 7, 8, 9, 10]) await say("marking", `Here is my answer to question ${n}: it depends on what the notes say, but mostly it is because the receiver has to know what the sender wants, and the main point is that both sides agree on it first. Mark it strictly, point by point, and tell me what I missed.`);
    console.log(`After ${round * 10} questions`);
    report(process.env.MEASURE_RUN!);
  }
  await say("explain", "Explain the hardest idea in this topic more simply, with one example.");
}

function report(run: string): void {
  if (!existsSync(log)) return;
  const jobs = new Map<string, number[]>(), prompts: number[] = [];
  for (const line of readFileSync(log, "utf8").trim().split("\n").map((l) => JSON.parse(l))) {
    const { input_tokens: input = 0, cache_creation_input_tokens: written = 0, cache_read_input_tokens: read = 0, output_tokens: output = 0 } = line.usage ?? {};
    // Claude Code can say twice that it is done. The second time it has used nothing.
    if (line.run !== run || !(line.usd || output)) continue;
    // A search is done by another model for Claude Code, so it is only counted there.
    const searches = (Object.values(line.models ?? {}) as { webSearchRequests?: number }[]).reduce((n, model) => n + (model.webSearchRequests ?? 0), 0);
    jobs.set(line.job, (jobs.get(line.job) ?? [0, 0, 0, 0, 0, 0, 0]).map((n, i) => n + [1, input, written, read, output, searches, line.usd ?? 0][i]!));
    prompts.push(input + written + read);
  }
  console.log("requests | input | cache write | cache read | output | searches | usd | job");
  for (const [job, row] of jobs) console.log([...row.slice(0, 6), row[6]!.toFixed(4), job].join(" | "));
  const sum = (i: number) => [...jobs.values()].reduce((n, row) => n + row[i]!, 0), [fresh, again, reply] = PRICES[run.replace("chat-", "").split(":")[0]!]!, last = prompts.at(-1) ?? 0;
  console.log(`total usd ${sum(6).toFixed(4)}`);
  if (run.startsWith("chat-")) console.log(`with everything said before reused, usd ${((last * fresh + (prompts.reduce((n, p) => n + p, 0) - last) * again + sum(4) * reply) / 1e6).toFixed(4)}`);
}
