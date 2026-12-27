import { app, clipboard, Menu, shell, type MenuItemConstructorOptions, type WebContents } from "electron";
import { join } from "node:path";
import { PRIVACY_PAGE, SOURCE_PAGE } from "@snow/shared";
import { webPage } from "./addresses.ts";

type Item = MenuItemConstructorOptions;
const mac = process.platform === "darwin";
const line: Item = { type: "separator" };

export function setMenu(data: string): void {
  const about: Item = { role: "about", label: "About Snow Study" };
  const edit: Item[] = [
    { role: "undo", label: "Undo" }, { role: "redo", label: "Redo" }, line,
    { role: "cut", label: "Cut" }, { role: "copy", label: "Copy" }, { role: "paste", label: "Paste" }, { role: "pasteAndMatchStyle", label: "Paste without formatting" }, line,
    { role: "selectAll", label: "Select all" },
  ];
  const view: Item[] = [
    { role: "zoomIn", label: "Zoom in" },
    // The key that says "+" is "=" until Shift is held.
    { role: "zoomIn", accelerator: "CommandOrControl+=", visible: false, acceleratorWorksWhenHidden: true },
    { role: "zoomOut", label: "Zoom out" }, { role: "resetZoom", label: "Actual size" }, line,
    { role: "togglefullscreen", label: "Full screen" },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(mac ? [{ label: "Snow Study", submenu: [about, line, { role: "hide", label: "Hide Snow Study" }, { role: "hideOthers", label: "Hide others" }, { role: "unhide", label: "Show all" }, line, { role: "quit", label: "Quit Snow Study" }] } satisfies Item] : []),
    { label: "&File", submenu: [
      { label: "Open Snow Study's data folder", click: () => { void shell.openPath(data); } }, line,
      mac ? { role: "close", label: "Close window" } : { role: "quit", label: "Quit" },
    ] },
    { label: "&Edit", submenu: edit },
    { label: "&View", submenu: view },
    ...(mac ? [{ role: "windowMenu", label: "Window", submenu: [{ role: "minimize", label: "Minimise" }, { role: "zoom", label: "Zoom" }, line, { role: "front", label: "Bring all to front" }] } satisfies Item] : []),
    { role: "help", label: "&Help", submenu: [
      { label: "Snow Study on GitHub", click: () => { void shell.openExternal(SOURCE_PAGE); } },
      { label: "Privacy", click: () => { void shell.openExternal(PRIVACY_PAGE); } },
      { label: "Licences", click: () => { void shell.openPath(join(process.resourcesPath, "THIRD-PARTY-LICENCES.txt")); } },
      ...(mac ? [] : [line, about]),
    ] },
  ]));
  app.setAboutPanelOptions({ applicationName: "Snow Study", applicationVersion: app.getVersion(), version: "", copyright: "Free and open source, under the MIT licence.", website: SOURCE_PAGE });
}

/** Electron has no right-click menu of its own, and many people paste their notes with one. */
export function addRightClickMenu(contents: WebContents): void {
  contents.on("context-menu", (_event, { isEditable, editFlags, selectionText, linkURL, dictionarySuggestions }) => {
    const link = webPage(linkURL);
    const items: Item[] = [
      ...dictionarySuggestions.map((word) => ({ label: word, click: () => contents.replaceMisspelling(word) })),
      ...(isEditable ? [{ role: "cut", label: "Cut", enabled: editFlags.canCut } satisfies Item] : []),
      ...(isEditable || selectionText ? [{ role: "copy", label: "Copy", enabled: editFlags.canCopy } satisfies Item] : []),
      ...(isEditable ? [{ role: "paste", label: "Paste", enabled: editFlags.canPaste }, { role: "selectAll", label: "Select all" }] satisfies Item[] : []),
      ...(link ? [{ label: "Copy link", click: () => clipboard.writeText(link) }] : []),
    ];
    if (items.length) Menu.buildFromTemplate(items).popup();
  });
}
