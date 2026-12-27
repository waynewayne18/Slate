import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { ConnectionInfo, TopicSummary } from "@snow/shared";
import { zipFor, productName } from "./paths.ts";
import { ask, firstScreen, later, OPEN_WITHIN_MS, type Page } from "./snow-page.ts";

/**
 * Tries the zip for this computer the way a person would: unpacks it, opens Snow Study, looks at the AIs it can use, makes a topic from a PDF
 * and a PDF from the topic, closes Snow Study, and opens it again to see that the topic is still there and that its PDF can be read. It also checks that Snow Study answers nobody but its own window.
 * It leaves a picture of the window beside the zip.
 * Any options are passed to Snow Study.
 */
const options = process.argv.slice(2);
const zip = zipFor(process.platform, process.arch), picture = zip.replace(/zip$/, "png");
const mac = process.platform === "darwin", windows = process.platform === "win32";
const CLOSE_WITHIN_MS = 20_000;

/** The ways to reach an AI that every shared copy must have. */
const AIS = ["ChatGPT", "GitHub Copilot", "OpenRouter", "Claude", "Gemini", "Kimi", "OpenAI", "DeepSeek"];
/** A page that says "Hello". */
const PDF = "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 99]/Contents 4 0 R/Resources<</Font<</F<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>>>>>>>endobj 4 0 obj<</Length 33>>stream\nBT /F 9 Tf 9 50 Td (Hello) Tj ET \nendstream endobj trailer<</Root 1 0 R>>";

/** Code for Snow Study's page that opens a topic's only file as a student does, and waits for the words on its page. */
const readPdf = (topic: string) => `(async () => {
  const wait = async (what) => { for (let i = 0; i < 100; i++) { const found = what(); if (found) return found; await new Promise((done) => setTimeout(done, 100)); } throw new Error("The PDF didn't open: " + what); };
  location.hash = "#/t/${topic}/material";
  (await wait(() => document.querySelector(".material-open"))).click();
  await wait(() => document.querySelector(".pdf-pages .textLayer")?.textContent.includes("Hello"));
})()`;

const folder = await mkdtemp(join(tmpdir(), "snow-check-"));
let running: ChildProcess | undefined;
try {
  unpack();
  const first = await openApp();
  console.log(`Snow Study opened: "${await first.run("document.title")}"`);
  const stranger = await fetch(`${await first.run("location.origin")}/api/topics`);
  if (stranger.status !== 403) throw new Error(`Another program on this computer got an answer from Snow Study (${stranger.status}).`);
  const names = (await first.run<ConnectionInfo[]>(ask("GET", "/connections"))).map(({ name }) => name);
  if (AIS.join() !== names.join()) throw new Error(`This copy offers ${names.join(", ")}, not ${AIS.join(", ")}.`);
  const { url } = await first.run<{ url: string }>(ask("POST", "/connections/copilot/connect"));
  if (!url.startsWith("https://github.com/")) throw new Error(`Signing in to Copilot would open ${url}.`);
  await first.run(ask("POST", "/connections/copilot/disconnect"));
  const { id } = await first.run<TopicSummary>(ask("POST", "/topics", JSON.stringify({ name: "Check" })));
  await first.run(ask("POST", `/topics/${id}/files?name=check.pdf&type=application/pdf`, PDF, "application/octet-stream"));
  const made = await first.run(`fetch("/api/topics/${id}/notes.pdf").then((reply) => reply.text()).then((text) => text.slice(0, 5))`);
  if (made !== "%PDF-") throw new Error(`The notes weren't made into a PDF: ${made}`);
  await first.close();

  const second = await openApp();
  const topics = await second.run<TopicSummary[]>(ask("GET", "/topics"));
  if (topics[0]?.sources !== 1) throw new Error(`The topic wasn't there after opening Snow Study again: ${JSON.stringify(topics)}`);
  await writeFile(picture, Buffer.from(await second.photograph(), "base64"));
  await second.run(readPdf(topics[0].id));
  await second.close();
  console.log("GitHub's program was downloaded and started, a PDF was read and one was made, Snow Study closed cleanly, and the topic and its PDF were still there when it was opened again");
} finally {
  running?.kill("SIGKILL");
  await rm(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
}

function unpack(): void {
  if (mac) execFileSync("ditto", ["-x", "-k", zip, folder]);
  else if (windows) execFileSync(join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe"), ["-xf", zip, "-C", folder]);
  else execFileSync("unzip", ["-q", zip, "-d", folder]);
}

async function openApp(): Promise<Page & { close(): Promise<void> }> {
  const program = join(folder, productName, mac ? `${productName}.app/Contents/MacOS/${productName}` : windows ? `${productName}.exe` : productName);
  const snow = running = spawn(program, ["--remote-debugging-port=0", `--user-data-dir=${join(folder, "person")}`, ...options], { stdio: ["ignore", "inherit", "pipe"] });
  const ended = new Promise<number | null>((done) => snow.once("exit", done));
  let said = "";
  const debuggerAddress = new Promise<string>((found, fail) => {
    snow.stderr.on("data", (text: Buffer) => {
      said += text;
      const address = /DevTools listening on ws:\/\/([^/]+)/.exec(said)?.[1];
      if (address) found(`http://${address}`);
    });
    void ended.then((code) => fail(new Error(`Snow Study stopped while it was opening (${code}).\n${said}`)));
    void later(OPEN_WITHIN_MS).then(() => fail(new Error(`Snow Study didn't open.\n${said}`)));
  });
  const page = await firstScreen(await debuggerAddress);
  return { ...page, close: async () => {
    // Closing the window leaves Snow Study, except on a Mac.
    if (mac) snow.kill(); else await page.run("window.close()").catch(() => undefined);
    const code = await Promise.race([ended, later(CLOSE_WITHIN_MS).then(() => "too late")]);
    if (code !== 0) throw new Error(`Snow Study didn't close cleanly (${code}).\n${said}`);
  } };
}
