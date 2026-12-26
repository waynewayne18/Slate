import { Settings, type Api } from "@slate/shared";
import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";
import { check, Id } from "./inputs.ts";

const ConnectionPath = z.object({ connection: Id });
const Key = z.object({ key: z.string().max(1000).optional() });
const connectionOf = (request: FastifyRequest) => check(ConnectionPath, request.params).connection;

/** The settings, the ways to reach an AI, and new versions. A key goes in here and never comes back out. */
export function settingsRoutes(app: FastifyInstance, slate: Api): void {
  app.get("/api/settings", () => slate.settings());
  app.patch("/api/settings", (request) => slate.saveSettings(check(Settings.partial(), request.body)));
  app.get("/api/connections", () => slate.connections());
  app.post("/api/connections/:connection/connect", (request) => slate.connect(connectionOf(request), check(Key, request.body).key));
  app.post("/api/connections/:connection/disconnect", async (request, reply) => { await slate.disconnect(connectionOf(request)); return reply.send(); });
  app.get("/api/update", () => slate.lookForUpdate());
}
