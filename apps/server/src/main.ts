import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { startServer } from "./start.ts";

/** What `npm start` runs. */
const root = resolve(import.meta.dirname, "../../.."), { SNOW_DATA = "data", SNOW_CLAUDE_CODE, SNOW_CREDITS, PORT } = process.env, port = Number(PORT || 4310);
/** Every copy goes by the version of the app that people download. */
const { version } = JSON.parse(readFileSync(resolve(root, "apps/desktop/package.json"), "utf8")) as { version: string };

const server = await startServer({ data: resolve(root, SNOW_DATA), web: resolve(root, "apps/web/dist"), version, port, claudeCode: SNOW_CLAUDE_CODE === "1", creditsServer: SNOW_CREDITS }).catch((error: NodeJS.ErrnoException) => {
  if (error.code !== "EADDRINUSE") throw error;
  console.error(`Something is already using port ${port}. If that is Snow Study, open http://127.0.0.1:${port}. If not, set PORT to another number and start Snow Study again.`);
  process.exit(1);
});
console.log(`Snow Study is ready. Open ${server.url} in your browser. Press Ctrl+C here to stop it.`);

for (const signal of ["SIGINT", "SIGTERM"] as const) process.once(signal, () => { void server.close().finally(() => process.exit()); });
