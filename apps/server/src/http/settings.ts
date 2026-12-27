import { Settings, type Api } from "@slate/shared";
import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";
import { check, Id } from "./inputs.ts";
import { slowly } from "./slowly.ts";

const ConnectionPath = z.object({ connection: Id });
const Key = z.object({ key: z.string().max(1000).optional() });
/** The core says how long it may be. This only keeps out what could never be right. */
const SlateMdText = z.object({ text: z.string().max(200_000, "That's too long for slate.md. Put your notes in Material.") });
const connectionOf = (request: FastifyRequest) => check(ConnectionPath, request.params).connection;

/** The settings, slate.md, how Perry feels, the ways to reach an AI, and new versions. A key goes in here and never comes back out. */
export function settingsRoutes(app: FastifyInstance, slate: Api): void {
  app.get("/api/settings", () => slate.settings());
  app.patch("/api/settings", (request) => slate.saveSettings(check(Settings.partial(), request.body)));
  app.get("/api/perry", () => slate.perry());
  app.post("/api/perry/reading", async (_request, reply) => { await slate.noteReading(); return reply.send(); });
  app.get("/api/slate-md", () => slate.slateMd());
  app.put("/api/slate-md", (request, reply) => { const { text } = check(SlateMdText, request.body); return slowly(reply, () => slate.saveSlateMd(text)); });
  app.post("/api/slate-md/suggestion", (_request, reply) => slowly(reply, () => slate.suggestion()));
  app.post("/api/slate-md/suggestion/answer", (request, reply) => { const { accept } = check(z.object({ accept: z.boolean() }), request.body); return slowly(reply, () => slate.settleSuggestion(accept)); });
  app.get("/api/connections", () => slate.connections());
  app.post("/api/connections/:connection/connect", (request) => slate.connect(connectionOf(request), check(Key, request.body).key));
  app.post("/api/connections/:connection/disconnect", async (request, reply) => { await slate.disconnect(connectionOf(request)); return reply.send(); });
  app.get("/api/about", () => slate.about());
  app.get("/api/update", () => slate.lookForUpdate());
}
