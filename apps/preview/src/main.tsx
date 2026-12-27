import { createRoot } from "react-dom/client";
import { App } from "@slate/web/app";
import { hashRouter, memoryRouter } from "@slate/web/router";
import { submitWithinPage } from "./forms.ts";
import { createPreview } from "./preview.ts";
import { databases, samples } from "./samples/index.ts";
import { followTheme } from "./theme.ts";
import "./preview.css";

const contents = { samples, preparing: [databases], pace: { mark: 700, word: 25, questions: 2_500, part: 20_000, partsAtOnce: 4 } };
const page = document.getElementById("root")!;

async function start() {
  if (!import.meta.env.DEV) submitWithinPage();
  // The test bench for the other screens is left out of the shared page.
  const api = import.meta.env.DEV ? await (await import("./bench/index.ts")).openBench(contents, new URLSearchParams(location.search)) : await createPreview(contents);
  const router = import.meta.env.DEV ? hashRouter() : memoryRouter(), root = createRoot(page);
  let turn = 0;
  // A new key makes the screens read the settings again.
  const show = () => root.render(<App key={turn++} api={api} router={router} />);
  await followTheme(api, show);
  show();
}
start().catch((error: unknown) => {
  page.textContent = "The preview couldn't start. It needs an up-to-date browser.";
  throw error;
});
