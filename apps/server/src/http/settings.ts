import { Settings, type Api } from "@snow/shared";
import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";
import { check, Id } from "./inputs.ts";
import { slowly } from "./slowly.ts";

const ConnectionPath = z.object({ connection: Id });
const Key = z.object({ key: z.string().max(1000).optional() });
/** The core says how long it may be. This only keeps out what could never be right. */
const SnowMdText = z.object({ text: z.string().max(200_000, "That's too long for snow.md. Put your notes in Material.") });
const Pack = z.object({ pack: z.string().min(1).max(100) });
const connectionOf = (request: FastifyRequest) => check(ConnectionPath, request.params).connection;

/** The settings, snow.md, how Perry feels, the ways to reach an AI, and new versions. A key goes in here and never comes back out. A credits code does, but only when the student asks for it. */
export function settingsRoutes(app: FastifyInstance, snow: Api): void {
  app.get("/api/settings", () => snow.settings());
  app.patch("/api/settings", (request) => snow.saveSettings(check(Settings.partial(), request.body)));
  app.get("/api/perry", () => snow.perry());
  app.post("/api/perry/reading", async (_request, reply) => { await snow.noteReading(); return reply.send(); });
  app.get("/api/snow-md", () => snow.snowMd());
  app.put("/api/snow-md", (request, reply) => { const { text } = check(SnowMdText, request.body); return slowly(reply, () => snow.saveSnowMd(text)); });
  app.post("/api/snow-md/suggestion", (_request, reply) => slowly(reply, () => snow.suggestion()));
  app.post("/api/snow-md/suggestion/answer", (request, reply) => { const { accept } = check(z.object({ accept: z.boolean() }), request.body); return slowly(reply, () => snow.settleSuggestion(accept)); });
  app.get("/api/connections", () => snow.connections());
  app.post("/api/connections/:connection/connect", (request) => snow.connect(connectionOf(request), check(Key, request.body).key));
  app.post("/api/connections/:connection/disconnect", async (request, reply) => { await snow.disconnect(connectionOf(request)); return reply.send(); });
  app.post("/api/connections/:connection/buy", (request) => snow.buy(connectionOf(request), check(Pack, request.body).pack));
  app.post("/api/connections/:connection/credits-code", (request) => snow.creditsCode(connectionOf(request)));
  app.get("/api/about", () => snow.about());
  app.get("/api/update", () => snow.lookForUpdate());
}
