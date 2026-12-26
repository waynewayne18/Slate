import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
const [address, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.connectOverCDP(address);
const page = browser.contexts()[0].pages().find((p) => p.url().startsWith("http://127.0.0.1"));
page.setDefaultTimeout(8000);
const shot = async (name) => {
  await page.waitForTimeout(1200);
  if (process.platform === "win32") execFileSync("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", new URL("screen.ps1", import.meta.url).pathname.slice(1), `${out}\\${name}.png`], { stdio: "inherit" });
  else await page.screenshot({ path: `${out}/${name}.png` });
  console.log("took", name);
};
const go = async (hash) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(1500); };
const attempt = async (what, run) => { try { await run(); } catch (e) { console.log("skipped", what, String(e).slice(0, 300)); } };
const T = "#/t/computer-networks/";
await page.waitForSelector(".home-topic");
await shot("01-all-topics");
for (const [i, tab] of ["smart", "quickfire", "flashcards", "revise", "test", "material", "progress", "timer"].entries()) await attempt(tab, async () => {
  await go(T + tab);
  if (tab === "smart") {
    await shot("02-smart-start");
    await page.locator("main .btn.primary").first().click().catch(() => console.log("already in a session"));
  }
  await shot(`${String(i + 3).padStart(2, "0")}-${tab}`);
});
await attempt("settings", async () => { await go("#/settings"); await shot("11-settings"); });
await attempt("bars", async () => { await go(T + "flashcards"); await page.mouse.move(400, 300); await page.mouse.move(2, 300); await page.waitForTimeout(600); await shot("12-left-bar"); });
process.exit(0);
