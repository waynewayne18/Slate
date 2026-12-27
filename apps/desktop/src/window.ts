import { join } from "node:path";
import { app, BrowserWindow, nativeTheme, screen, session, shell, type WebContents } from "electron";
import { isHome, webPage } from "./addresses.ts";
import { addRightClickMenu } from "./menu.ts";
import type { Server } from "./server.ts";
import { placeWindow, readState, saveState } from "./window-state.ts";

/** Copying, such as a sign-in code. Everything else a page can ask for, from the camera to notifications, is refused. */
const ALLOWED = new Set(["clipboard-sanitized-write"]);

/** Opens Snow Study's window on its own server, where and how it was last time. */
export function openWindow({ url: home, headers }: Pick<Server, "url" | "headers">, onCrash: () => void): BrowserWindow {
  const file = join(app.getPath("userData"), "window.json");
  const state = readState(file);
  const main = screen.getPrimaryDisplay();
  const others = screen.getAllDisplays().filter((display) => display.id !== main.id);
  nativeTheme.themeSource = themeOf(state.ground);
  refusePermissions();
  session.defaultSession.webRequest.onBeforeSendHeaders({ urls: [`${home}/*`] }, ({ requestHeaders }, send) => send({ requestHeaders: { ...requestHeaders, ...headers } }));
  // On a Mac the system checks spelling. Elsewhere Electron would fetch a dictionary from Google, and Snow Study contacts nobody unasked.
  session.defaultSession.setSpellCheckerLanguages([]);
  const window = new BrowserWindow({
    ...placeWindow(state.area, [main.workArea, ...others.map((display) => display.workArea)]),
    minWidth: 400, minHeight: 480, title: "Snow Study", icon: join(import.meta.dirname, "icon.png"),
    // Shown once the page has drawn itself, so opening Snow Study never flashes white.
    show: false, backgroundColor: state.ground,
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true, sandbox: true, nodeIntegration: false, webSecurity: true, devTools: !app.isPackaged,
      zoomFactor: state.zoom,
      // Otherwise a timer in a window that is out of sight could ring up to a minute late.
      backgroundThrottling: false,
    },
  });
  const { webContents: contents } = window;
  guard(contents, home);
  addRightClickMenu(contents);
  contents.on("render-process-gone", (_event, { reason }) => { if (reason !== "clean-exit") onCrash(); });

  // The page says which colour it stands on, so the title bar, menus and dialogs can match Snow Study's own light or dark setting.
  contents.on("did-change-theme-color", (_event, color) => {
    if (!color) return;
    state.ground = color;
    window.setBackgroundColor(color);
    nativeTheme.themeSource = themeOf(color);
  });
  window.once("ready-to-show", () => { if (state.maximised) window.maximize(); window.show(); });
  window.on("close", () => saveState(file, { area: window.getNormalBounds(), maximised: window.isMaximized(), zoom: contents.getZoomFactor(), ground: state.ground }));
  void window.loadURL(home);
  return window;
}

const themeOf = (ground: string) => (parseInt(ground.slice(1), 16) > 0x808080 ? "light" : "dark");

/** Study material and AI replies are shown in this page, so it may do as little as possible: it stays on Snow Study, and other sites open in the person's browser. */
function guard(contents: WebContents, home: string): void {
  const leave = (address: string) => {
    const page = webPage(address);
    if (page) void shell.openExternal(page);
  };
  contents.setWindowOpenHandler(({ url }) => {
    if (isHome(home, url)) void contents.loadURL(url);
    else leave(url);
    return { action: "deny" };
  });
  contents.on("will-frame-navigate", (event) => {
    if (isHome(home, event.url)) return;
    event.preventDefault();
    if (event.isMainFrame) leave(event.url);
  });
  contents.on("will-redirect", (event) => { if (!isHome(home, event.url)) event.preventDefault(); });
  contents.on("will-attach-webview", (event) => event.preventDefault());
}

function refusePermissions(): void {
  session.defaultSession.setPermissionRequestHandler((_contents, permission, answer) => answer(ALLOWED.has(permission)));
  session.defaultSession.setPermissionCheckHandler((_contents, permission) => ALLOWED.has(permission));
}
