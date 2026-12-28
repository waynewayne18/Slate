import { Amount, QuickfireFrom, Rating, RecallState, StudyTime, type Api } from "@snow/shared";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { check, Id, recallOf, sessionOf, studyTimeOf, topicOf } from "./inputs.ts";
import { slowly } from "./slowly.ts";

const Mode = z.enum(["smart", "test"]);
const Which = z.object({ mode: Mode });
const Start = z.object({ mode: Mode, minutes: z.number().positive().max(24 * 60).optional(), questions: Amount.optional(), restart: z.boolean().optional() });
const Range = z.object({ from: QuickfireFrom });
const Written = z.string().max(50_000, "That answer is too long to mark. Shorten it, then try again.");
const Step = z.object({ position: z.number().int().nonnegative(), answer: Written.optional() });
const Answer = z.object({ questionId: Id, answer: Written });
const Studied = StudyTime.omit({ id: true }).extend({ startedAt: z.iso.datetime() });
const Rate = Rating.extend({ id: Id, good: z.boolean().nullable() });
const Remembered = z.object({ categoryId: Id.optional(), text: z.string().trim().min(1, "Write down what you know first.").max(50_000, "That is too long to check in one go. Pick one part of the topic.") });
const Correction = z.object({ conceptId: Id, state: RecallState });
const Message = z.object({ text: z.string().trim().min(1, "Write something to ask first.").max(50_000, "That message is too long. Shorten it, then send it again.") });

/** Sessions, quickfire, results, study time and the chat with Perry. */
export function studyRoutes(app: FastifyInstance, snow: Api): void {
  app.get("/api/topics/:topic/sessions", (request) => snow.sessions(topicOf(request)));
  app.post("/api/topics/:topic/sessions", (request, reply) => {
    const topic = topicOf(request), { mode, ...options } = check(Start, request.body);
    return slowly(reply, () => snow.startSession(topic, mode, options));
  });
  app.get("/api/topics/:topic/sessions/current", (request) => snow.currentSession(topicOf(request), check(Which, request.query).mode));
  app.post("/api/topics/:topic/sessions/:session/advance", (request, reply) => {
    const { topic, session } = sessionOf(request), { position, answer } = check(Step, request.body);
    return slowly(reply, () => snow.advance(topic, session, position, answer));
  });
  app.post("/api/topics/:topic/sessions/:session/go-to", (request) => {
    const { topic, session } = sessionOf(request), { position } = check(Step, request.body);
    return snow.goToStep(topic, session, position);
  });
  app.put("/api/topics/:topic/sessions/:session/answers", async (request, reply) => {
    const { topic, session } = sessionOf(request), { questionId, answer } = check(Answer, request.body);
    await snow.saveAnswer(topic, session, questionId, answer);
    return reply.send();
  });
  app.post("/api/topics/:topic/sessions/:session/finish", (request, reply) => { const { topic, session } = sessionOf(request); return slowly(reply, () => snow.finishSession(topic, session)); });

  app.get("/api/topics/:topic/quickfire", (request) => snow.quickfire(topicOf(request), check(Range, request.query).from));
  app.post("/api/topics/:topic/quickfire", (request, reply) => {
    const topic = topicOf(request), { questionId, answer } = check(Answer, request.body);
    return slowly(reply, () => snow.answerQuickfire(topic, questionId, answer));
  });
  app.get("/api/topics/:topic/recalls", (request) => snow.recalls(topicOf(request)));
  app.post("/api/topics/:topic/recalls", (request, reply) => {
    const topic = topicOf(request), { categoryId, text } = check(Remembered, request.body);
    return slowly(reply, () => snow.checkRecall(topic, { text, ...(categoryId ? { categoryId } : {}) }));
  });
  app.patch("/api/topics/:topic/recalls/:recall", (request) => {
    const { topic, recall } = recallOf(request), { conceptId, state } = check(Correction, request.body);
    return snow.correctRecall(topic, recall, conceptId, state);
  });
  app.get("/api/topics/:topic/ratings", (request) => snow.ratings(topicOf(request)));
  app.put("/api/topics/:topic/ratings", async (request, reply) => { await snow.rate(topicOf(request), check(Rate, request.body)); return reply.send(); });
  app.get("/api/topics/:topic/attempts", (request) => snow.attempts(topicOf(request)));
  app.get("/api/topics/:topic/progress", (request) => snow.progress(topicOf(request)));

  app.get("/api/topics/:topic/study-times", (request) => snow.studyTimes(topicOf(request)));
  app.put("/api/topics/:topic/study-times/:time", async (request, reply) => {
    const { topic, time } = studyTimeOf(request);
    await snow.saveStudyTime(topic, { id: time, ...check(Studied, request.body) });
    return reply.send();
  });
  app.delete("/api/topics/:topic/study-times/:time", async (request, reply) => { const { topic, time } = studyTimeOf(request); await snow.removeStudyTime(topic, time); return reply.send(); });

  app.get("/api/topics/:topic/chat", (request) => snow.chat(topicOf(request)));
  app.post("/api/topics/:topic/chat", (request, reply) => {
    const topic = topicOf(request), { text } = check(Message, request.body);
    return slowly(reply, (send) => snow.ask(topic, text, { onText: (piece) => send({ text: piece }), onStatus: (status) => send({ status }) }));
  });
}
