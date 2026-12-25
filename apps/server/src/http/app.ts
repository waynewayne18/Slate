import multipart from "@fastify/multipart";
import Fastify, { type FastifyInstance } from "fastify";
import { z } from "zod";
import { Settings, type Question } from "@slate/shared";
import { AiError, type GetProvider } from "../ai/index.ts";
import { BuildBusy, type ContentBuilder } from "../content/builder.ts";
import { cardsToCsv } from "../export/cards-csv.ts";
import { notesToPdf } from "../export/notes-pdf.ts";
import { readFile, UnreadableFile } from "../ingest/index.ts";
import type { SettingsStore } from "../storage/settings-store.ts";
import type { TopicStore } from "../storage/topic-store.ts";
import { chat } from "../study/chat.ts";
import { StudyError, type StudyService } from "../study/study-service.ts";

export interface AppDeps { store: TopicStore; settings: SettingsStore; builder: ContentBuilder; study: StudyService; getProvider: GetProvider }
class NotFound extends Error {}

const LOCAL = /^(localhost|127\.0\.0\.1)(:\d+)?$/;
const TopicParams = z.object({ topic: z.string().regex(/^[a-z0-9-]+$/) });

export function createApp(deps: AppDeps): FastifyInstance {
  const { store, settings, builder, study, getProvider } = deps;
  const app = Fastify({ bodyLimit: 20 * 1024 * 1024 });
  app.register(multipart, { limits: { fileSize: 50 * 1024 * 1024, files: 20 } });

  // Only pages served from this computer may call the app, so another website can't read notes or spend usage.
  app.addHook("onRequest", async (request, reply) => {
    const { host, origin } = request.headers;
    if (!host || !LOCAL.test(host) || (origin && !LOCAL.test(origin.replace(/^https?:\/\//, "")))) return reply.code(403).send({ error: "Only available on this computer." });
  });
  app.setErrorHandler((error, _request, reply) => {
    const status = error instanceof NotFound ? 404 : error instanceof z.ZodError ? 400 : error instanceof UnreadableFile ? 415
      : error instanceof StudyError || error instanceof BuildBusy ? 409 : error instanceof AiError ? (error.kind === "auth" ? 401 : 502) : (error as { statusCode?: number }).statusCode ?? 500;
    if (status === 500) console.error(error);
    reply.code(status).send({ error: status === 500 ? "Something went wrong." : error instanceof z.ZodError ? "That request wasn't valid." : (error as Error).message });
  });

  const topicOf = async (params: unknown) => {
    const topic = await store.topic(TopicParams.parse(params).topic);
    if (!topic) throw new NotFound("No such topic.");
    return topic;
  };

  app.get("/api/topics", async () => Promise.all((await store.topics()).map(async (t) => ({ ...t, sources: (await store.sources(t.id)).length, progress: (await study.progress(t.id)).smartCoverage }))));
  app.post("/api/topics", async (r) => store.createTopic(z.object({ name: z.string().trim().min(1).max(80) }).parse(r.body).name));
  app.get("/api/topics/:topic", async (r) => { const t = await topicOf(r.params); return { ...t, sources: await store.sources(t.id), outline: await store.outline(t.id), build: await builder.status(t.id) }; });

  app.post("/api/topics/:topic/text", async (r) => {
    const t = await topicOf(r.params);
    const body = z.object({ name: z.string().trim().min(1).default("Pasted text"), text: z.string().trim().min(1) }).parse(r.body);
    return store.addSource(t.id, body.name, body.text);
  });
  app.post("/api/topics/:topic/files", async (r) => {
    const t = await topicOf(r.params);
    const added = [];
    for await (const file of r.files()) added.push(await store.addSource(t.id, file.filename, await readFile(file.filename, await file.toBuffer(), getProvider)));
    return added;
  });
  app.post("/api/topics/:topic/build", async (r, reply) => {
    const t = await topicOf(r.params);
    if (!(await store.sources(t.id)).length) throw new StudyError("Add some material first.");
    if ((await builder.status(t.id)).state === "running") throw new BuildBusy("This topic is already being built.");
    builder.start(t.id).catch(() => { /* saved in the build status */ });
    return reply.code(202).send({ started: true });
  });

  app.get("/api/topics/:topic/cards", async (r) => store.cards((await topicOf(r.params)).id));
  app.get("/api/topics/:topic/cards.csv", async (r, reply) => { const t = await topicOf(r.params); return reply.type("text/csv; charset=utf-8").header("content-disposition", `attachment; filename="${t.id}-flashcards.csv"`).send(cardsToCsv(await store.cards(t.id))); });
  app.get("/api/topics/:topic/notes", async (r) => store.notes((await topicOf(r.params)).id));
  app.get("/api/topics/:topic/notes.pdf", async (r, reply) => { const t = await topicOf(r.params); return reply.type("application/pdf").header("content-disposition", `attachment; filename="${t.id}-notes.pdf"`).send(await notesToPdf(t.name, await store.notes(t.id))); });
  app.get("/api/topics/:topic/questions", async (r) => (await store.questions((await topicOf(r.params)).id)).map(withoutAnswer));
  app.post("/api/topics/:topic/questions", async (r) => {
    const body = z.object({ categoryId: z.string(), request: z.string().max(1000).optional() }).parse(r.body);
    return { added: await builder.moreQuestions((await topicOf(r.params)).id, body.categoryId, body.request) };
  });

  app.post("/api/topics/:topic/sessions", async (r) => study.open((await topicOf(r.params)).id, z.object({ mode: z.enum(["smart", "test"]) }).parse(r.body).mode));
  app.post("/api/topics/:topic/sessions/:session/advance", async (r) => {
    const { session } = z.object({ session: z.uuid() }).parse(r.params);
    const body = z.object({ position: z.number().int().nonnegative(), answer: z.string().max(20_000).optional() }).parse(r.body);
    return study.advance((await topicOf(r.params)).id, session, body.position, body.answer);
  });
  app.get("/api/topics/:topic/quickfire", async (r) => { const q = await study.quickfire((await topicOf(r.params)).id); return { question: q ? withoutAnswer(q) : null }; });
  app.post("/api/topics/:topic/quickfire", async (r) => {
    const body = z.object({ questionId: z.string(), answer: z.string().max(20_000) }).parse(r.body);
    return study.answer((await topicOf(r.params)).id, body.questionId, body.answer, "quickfire");
  });
  app.get("/api/topics/:topic/attempts", async (r) => store.attempts((await topicOf(r.params)).id));
  app.get("/api/topics/:topic/progress", async (r) => study.progress((await topicOf(r.params)).id));

  app.get("/api/topics/:topic/chat", async (r) => store.chat((await topicOf(r.params)).id));
  app.post("/api/topics/:topic/chat", async (r, reply) => {
    const t = await topicOf(r.params);
    const { text } = z.object({ text: z.string().trim().min(1).max(8000) }).parse(r.body);
    reply.hijack();
    reply.raw.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache" });
    const send = (event: object) => reply.raw.write(`data: ${JSON.stringify(event)}\n\n`);
    try { send({ done: await chat(store, getProvider, t.id, text, (chunk) => send({ text: chunk })) }); }
    catch (e) { send({ error: e instanceof AiError ? e.message : "Something went wrong." }); }
    reply.raw.end();
  });

  app.get("/api/settings", async () => ({ ...(await settings.get()), hasApiKey: Boolean(await settings.apiKey()) }));
  app.patch("/api/settings", async (r) => settings.update(Settings.partial().parse(r.body)));
  app.put("/api/settings/api-key", async (r) => { await settings.setApiKey(z.object({ apiKey: z.string().trim().optional() }).parse(r.body).apiKey || undefined); return { ok: true }; });
  return app;
}

/** The browser gets questions without their answers or mark schemes. */
function withoutAnswer(q: Question) {
  const { modelAnswer: _m, idea: _i, ...rest } = q;
  if (rest.type === "mcq") { const { answerIndex: _a, ...open } = rest; return open; }
  const { markScheme: _s, ...open } = rest;
  return open;
}
