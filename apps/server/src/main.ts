import { existsSync } from "node:fs";
import { resolve } from "node:path";
import fastifyStatic from "@fastify/static";
import { providerFrom } from "./ai/index.ts";
import { ContentBuilder } from "./content/builder.ts";
import { findCommonsImage } from "./content/commons-images.ts";
import { createApp } from "./http/app.ts";
import { Files } from "./storage/files.ts";
import { SettingsStore } from "./storage/settings-store.ts";
import { TopicStore } from "./storage/topic-store.ts";
import { StudyService } from "./study/study-service.ts";

const files = new Files(resolve(process.env.STUDY_DATA ?? resolve(import.meta.dirname, "../../../data")));
const store = new TopicStore(files);
const settings = new SettingsStore(files);
const getProvider = providerFrom(settings);
const app = createApp({
  store, settings, getProvider,
  builder: new ContentBuilder({ store, getProvider, findImage: findCommonsImage, random: Math.random }),
  study: new StudyService(store, getProvider, Math.random),
});
const web = resolve(import.meta.dirname, "../../web/dist");
if (existsSync(web)) app.register(fastifyStatic, { root: web });
const port = Number(process.env.PORT ?? 4310);
await app.listen({ host: "127.0.0.1", port });
console.log(`Study app is running at http://localhost:${port}`);
