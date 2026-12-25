import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, test } from "vitest";
import { placeWindow, readState, saveState } from "../src/window-state.ts";

const folder = mkdtempSync(join(tmpdir(), "slate-window-")), file = join(folder, "window.json");
afterAll(() => rmSync(folder, { recursive: true }));

test("the window is remembered, and a missing or broken file is forgotten", () => {
  expect(readState(file)).toMatchObject({ maximised: false, zoom: 1, ground: "#000000" });
  const state = { area: { x: 10, y: 20, width: 900, height: 700 }, maximised: true, zoom: 1.2, ground: "#ffffff" };
  saveState(file, state);
  expect(readState(file)).toEqual(state);
  writeFileSync(file, "{ \"area\":");
  expect(readState(file)).toMatchObject({ maximised: false, zoom: 1 });
});

describe("where the window opens", () => {
  const laptop = { x: 0, y: 25, width: 1440, height: 875 }, second = { x: 1440, y: 0, width: 1920, height: 1080 };
  const area = (x: number, y: number) => ({ x, y, width: 900, height: 700 });

  test("where it was, on any screen that is still there", () => {
    expect(placeWindow(area(100, 100), [laptop])).toEqual(area(100, 100));
    expect(placeWindow(area(2000, 50), [laptop, second])).toEqual(area(2000, 50));
  });
  test("in the middle of the main screen if its title bar can't be reached", () => {
    for (const lost of [area(2000, 50), area(100, 890), area(100, -300), area(-850, 100)]) expect(placeWindow(lost, [laptop]), JSON.stringify(lost)).toEqual({ width: 1280, height: 860 });
  });
  test("never bigger than a small screen the first time", () => {
    expect(placeWindow(undefined, [{ x: 0, y: 0, width: 1024, height: 728 }])).toEqual({ width: 1024, height: 728 });
  });
});
