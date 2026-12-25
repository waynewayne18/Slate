import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app/app.tsx";
import { httpApi } from "./app/http-api.ts";
import { hashRouter } from "./app/router.tsx";

createRoot(document.getElementById("root")!).render(<StrictMode><App api={httpApi()} router={hashRouter()} /></StrictMode>);
