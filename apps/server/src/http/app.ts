import { readFile } from "node:fs/promises";
import { join, sep } from "node:path";
import fastifyStatic from "@fastify/static";
import { defaultSettings, type Api } from "@slate/shared";
import Fastify, { type FastifyInstance } from "fastify";
import { guard } from "./guard.ts";
import { Refusal, toProblem } from "./problems.ts";
import { settingsRoutes } from "./settings.ts";
import { studyRoutes } from "./study.ts";
import { folderRoutes, topicRoutes } from "./topics.ts";

/** `Api` over HTTP, and the built screens that use it. With a `key`, only for a window that knows it. */
export function createApp(slate: Api, web: string, key?: string): FastifyInstance {
  // An id in another alphabet is up to nine times longer in an address. Closing cuts off replies that are still being written.
  const app = Fastify({ forceCloseConnections: true, routerOptions: { maxParamLength: 2000 } });
  app.addContentTypeParser("application/octet-stream", { parseAs: "buffer" }, (_request, body, done) => { done(null, body); });
  app.setErrorHandler((error, _request, reply) => { const { status, body } = toProblem(error); return reply.status(status).send(body); });
  app.setNotFoundHandler(() => { throw new Refusal(404, "There's nothing here."); });
  guard(app, key);

  app.addHook("onSend", async (request, reply) => { if (request.url.startsWith("/api/")) reply.header("cache-control", "no-store"); });
  folderRoutes(app, slate);
  topicRoutes(app, slate);
  studyRoutes(app, slate);
  settingsRoutes(app, slate);

  // The page asks for the settings itself, but only once it is open. Until they came, it would be black in light mode and have the first pair of colours.
  app.get("/", async (_request, reply) => {
    const page = await readFile(join(web, "index.html"), "utf8"), { theme, colors } = await slate.settings().catch(() => defaultSettings);
    return reply.type("text/html; charset=utf-8").header("cache-control", "no-cache")
      .send(page.replace('data-theme="dark"', `data-theme="${theme}"`).replace('data-colors="pink-blue"', `data-colors="${colors}"`));
  });
  app.register(fastifyStatic, {
    root: web, cacheControl: false,
    // The build puts a fingerprint in the name of everything in assets/, so only the page itself can go out of date.
    setHeaders: (reply, path) => { reply.header("cache-control", path.includes(`${sep}assets${sep}`) ? "public, max-age=31536000, immutable" : "no-cache"); },
  });
  return app;
}
