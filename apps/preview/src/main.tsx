import { createRoot } from "react-dom/client";
import { createSlate, MemoryFiles } from "@slate/core";
import { SlateError } from "@slate/shared";
import { App } from "@slate/web/app";
import { hashRouter, memoryRouter } from "@slate/web/router";
import { PreviewAi } from "./preview-ai.ts";
import { addSample } from "./sample.ts";
import { samples } from "./samples/index.ts";

const inApp = () => { throw new SlateError("This works in the app, not in the preview.", "unavailable"); };
const files = new MemoryFiles();
for (const sample of samples) await addSample(files, sample);
const api = createSlate({
  files, findImage: async () => undefined, readUpload: async (file) => new TextDecoder().decode(file.data), makePdf: async () => inApp(),
  connections: { list: async () => [{ id: "preview", name: "Preview", about: "Nothing is connected in the preview.", setup: "installed", ready: true, detail: "Marks by keyword", models: [{ id: "preview", name: "Preview" }] }], connect: async () => inApp(), disconnect: async () => inApp(), open: async () => new PreviewAi() },
});
await api.saveSettings({ connection: "preview" });
createRoot(document.getElementById("root")!).render(<App api={api} router={import.meta.env.DEV ? hashRouter() : memoryRouter()} />);
