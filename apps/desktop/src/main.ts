import { join } from "node:path";
import { app, BrowserWindow, dialog } from "electron";
import type { TopicSummary } from "@snow/shared";
import { setMenu } from "./menu.ts";
import { startServer, type Server } from "./server.ts";
import { bringWork, storeData } from "./store.ts";
import { userFolder } from "./user-folder.ts";
import { openWindow } from "./window.ts";

const mac = process.platform === "darwin";
/** Whether this copy came from the Microsoft Store. */
const store = Boolean(process.windowsStore);
// Before anything is opened there. A folder that was asked for on the command line stays.
if (!app.commandLine.hasSwitch("user-data-dir")) app.setPath("userData", userFolder(app.getPath("userData"), app.getPath("appData")));
/** Apart from the browser's own files, so the folder holds only the student's work and is easy to back up. */
const usual = join(app.getPath("userData"), "data"), data = store ? storeData(process.env.LOCALAPPDATA!) : usual;
let server: Server | undefined;
let leaving: "no" | "asking" | "yes" = "no";

// A second copy would write to the same files, so it only brings the first one to the front.
if (app.requestSingleInstanceLock()) void app.whenReady().then(start).catch(cannotStart);
else app.quit();

async function start(): Promise<void> {
  setMenu(data);
  if (store) await bringWork(usual, data);
  server = await startServer({ data, store }, stoppedWorking);
  showWindow();
}

function showWindow(): void {
  const [window] = BrowserWindow.getAllWindows();
  if (window) {
    if (window.isMinimized()) window.restore();
    window.focus();
  } else if (server) {
    openWindow(server, stoppedWorking).on("close", (event) => {
      // Asked first, while there is still a window to stay in. On a Mac, closing the window isn't leaving.
      if (!mac && leaving !== "yes") { event.preventDefault(); app.quit(); }
    });
  }
}

app.on("second-instance", showWindow);
app.on("activate", showWindow);
app.on("window-all-closed", () => { if (!mac) app.quit(); });
app.on("before-quit", (event) => {
  if (!server || leaving === "yes") return;
  event.preventDefault();
  if (leaving === "no") void leave(server);
});

async function leave(running: Server): Promise<void> {
  leaving = "asking";
  const topics = await beingPrepared(running);
  if (topics.length && !(await wantsToLeave(topics))) { leaving = "no"; return; }
  for (const window of BrowserWindow.getAllWindows()) window.hide();
  await running.close();
  leaving = "yes";
  app.quit();
}

/** The names of topics whose cards, notes and questions are still being written. */
async function beingPrepared({ url, headers }: Server): Promise<string[]> {
  try {
    const reply = await fetch(new URL("/api/topics", url), { headers, signal: AbortSignal.timeout(2000) });
    return ((await reply.json()) as TopicSummary[]).filter((topic) => topic.state === "running").map((topic) => topic.name);
  } catch { return []; }
}

async function wantsToLeave(topics: string[]): Promise<boolean> {
  const { response } = await dialog.showMessageBox({
    type: "warning", title: "Snow Study",
    message: topics.length === 1 ? `${topics[0]} is still being prepared` : `${topics.length} topics are still being prepared`,
    detail: "If you quit now, the finished parts are kept. Start it again next time to carry on.",
    buttons: ["Keep Snow Study open", "Quit now"], defaultId: 0, cancelId: 0, noLink: true,
  });
  return response === 1;
}

/** The server or the page has died. Both save as they go, so opening Snow Study again carries on from the last save. */
async function stoppedWorking(): Promise<void> {
  if (leaving !== "no") return;
  leaving = "yes";
  const { response } = await dialog.showMessageBox({
    type: "error", title: "Snow Study", message: "Snow Study stopped working", detail: "Everything saved so far is safe. Open Snow Study again to carry on.",
    buttons: ["Open Snow Study again", "Quit"], defaultId: 0, cancelId: 1, noLink: true,
  });
  await server?.close();
  if (response === 0) app.relaunch();
  app.exit();
}

function cannotStart(error: unknown): void {
  dialog.showErrorBox("Snow Study couldn't start", `Check that this folder can be opened and that the disk isn't full, then open Snow Study again.\n\n${data}\n\nThe error was: ${error instanceof Error ? error.message : String(error)}`);
  app.exit(1);
}
