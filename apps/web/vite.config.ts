import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { pdfParts } from "./pdf-parts.ts";

export default defineConfig({ plugins: [react(), pdfParts], build: { chunkSizeWarningLimit: 700 }, server: { host: "127.0.0.1", port: 4311, proxy: { "/api": "http://127.0.0.1:4310" } } });
