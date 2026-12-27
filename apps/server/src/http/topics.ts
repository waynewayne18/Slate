import { CHANGE_MAX, maxUploadBytes, type Api, type FileData } from "@slate/shared";
import type { FastifyInstance, FastifyReply } from "fastify";
import { z } from "zod";
import { check, folderOf, Id, sourceOf, topicOf } from "./inputs.ts";
import { slowly } from "./slowly.ts";

const MEGABYTE = 1024 ** 2;
const nameFor = (what: string) => z.object({ name: z.string().trim().min(1, `Give the ${what} a name.`).max(200, "That name is too long. Use 200 characters or fewer.") });
const Name = nameFor("topic"), FolderName = nameFor("folder");
const Change = z.object({
  ...Name.partial().shape, folder: z.union([Id, z.literal("")]).optional(),
  purpose: z.string().trim().max(500, "That's a long answer. Say what the material is for in fewer words.").optional(),
});
const Text = z.object({ text: z.string().trim().min(1, "There's no text to add.").max(5_000_000, "That's too much text for one go. Add it in parts."), name: z.string().trim().min(1).max(200).optional() });
const Upload = z.object({ name: z.string().trim().min(1).max(500), type: z.string().max(200).default("") });
const More = z.object({ what: z.enum(["cards", "questions"]), categoryId: Id.optional(), request: z.string().trim().max(2000, "That's a long request. Say it in fewer words.").optional() });
const wish = z.string().trim().min(1, "Say what should be different.").max(CHANGE_MAX, "That's a long request. Say it in fewer words.");
const Rewrite = z.object({ what: z.enum(["cards", "questions", "notes"]), categoryId: Id.optional(), request: wish });

/** The folders that topics can be put in. */
export function folderRoutes(app: FastifyInstance, slate: Api): void {
  app.get("/api/folders", () => slate.folders());
  app.post("/api/folders", (request) => slate.createFolder(check(FolderName, request.body).name));
  app.patch("/api/folders/:folder", (request) => slate.renameFolder(folderOf(request), check(FolderName, request.body).name));
  app.delete("/api/folders/:folder", async (request, reply) => { await slate.removeFolder(folderOf(request)); return reply.send(); });
}

/** A topic, the material in it and what is made from that. */
export function topicRoutes(app: FastifyInstance, slate: Api): void {
  app.get("/api/topics", () => slate.topics());
  app.post("/api/topics", (request) => slate.createTopic(check(Name, request.body).name));
  app.get("/api/topics/:topic", (request) => slate.topic(topicOf(request)));
  app.patch("/api/topics/:topic", (request) => slate.changeTopic(topicOf(request), check(Change, request.body)));
  app.delete("/api/topics/:topic", async (request, reply) => { await slate.removeTopic(topicOf(request)); return reply.send(); });

  app.post("/api/topics/:topic/texts", { bodyLimit: 25 * MEGABYTE }, (request) => { const { text, name } = check(Text, request.body); return slate.addText(topicOf(request), text, name); });
  app.post("/api/topics/:topic/files", { bodyLimit: maxUploadBytes }, (request, reply) => {
    const topic = topicOf(request), file = { ...check(Upload, request.query), data: check(z.instanceof(Uint8Array), request.body) };
    return slowly(reply, () => slate.addFile(topic, file));
  });
  app.get("/api/topics/:topic/sources/:source/text", async (request, reply) => { const { topic, source } = sourceOf(request); return reply.type("text/plain; charset=utf-8").send(await slate.sourceText(topic, source)); });
  app.get("/api/topics/:topic/sources/:source/file", async (request, reply) => { const { topic, source } = sourceOf(request); return download(reply, await slate.sourceFile(topic, source)); });
  app.put("/api/topics/:topic/sources/:source/file", { bodyLimit: maxUploadBytes }, (request) => {
    const { topic, source } = sourceOf(request);
    return slate.keepFile(topic, source, { ...check(Upload, request.query), data: check(z.instanceof(Uint8Array), request.body) });
  });
  app.post("/api/topics/:topic/doubt", (request, reply) => { const topic = topicOf(request); return slowly(reply, () => slate.doubt(topic)); });
  app.post("/api/topics/:topic/build", async (request, reply) => { await slate.build(topicOf(request)); return reply.send(); });

  app.get("/api/topics/:topic/cards", (request) => slate.cards(topicOf(request)));
  app.get("/api/topics/:topic/notes", (request) => slate.notes(topicOf(request)));
  app.get("/api/topics/:topic/questions", (request) => slate.questions(topicOf(request)));
  app.post("/api/topics/:topic/more", (request, reply) => {
    const topic = topicOf(request), more = check(More, request.body);
    return slowly(reply, () => slate.writeMore(topic, more));
  });
  app.post("/api/topics/:topic/rewrite", (request, reply) => {
    const topic = topicOf(request), change = check(Rewrite, request.body);
    return slowly(reply, () => slate.rewrite(topic, change));
  });
  app.post("/api/topics/:topic/plan-change", (request, reply) => {
    const topic = topicOf(request), { wish: said } = check(z.object({ wish }), request.body);
    return slowly(reply, () => slate.planChange(topic, said));
  });
  app.get("/api/topics/:topic/cards.csv", async (request, reply) => download(reply, await slate.exportCards(topicOf(request))));
  app.get("/api/topics/:topic/notes.pdf", async (request, reply) => download(reply, await slate.exportNotes(topicOf(request))));
}

function download(reply: FastifyReply, { name, type, data }: FileData): FastifyReply {
  // The header takes any alphabet only in this form, which also has no quotes for a name to break out of.
  const safe = encodeURIComponent(name).replace(/['()*]/g, (letter) => `%${letter.charCodeAt(0).toString(16)}`);
  return reply.type(type).header("content-disposition", `attachment; filename*=UTF-8''${safe}`).send(Buffer.from(data));
}
