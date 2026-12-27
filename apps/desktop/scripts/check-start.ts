import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import type { ConnectionInfo, TopicSummary } from "@slate/shared";
import { zipFor } from "./paths.ts";

/**
 * Tries the zip for this computer the way a person would: unpacks it, opens Slate, looks at the AIs it can use, makes a topic from a PDF
 * and a PDF from the topic, closes Slate, and opens it again to see that the topic is still there and that its PDF can be read. It also checks that Slate answers nobody but its own window.
 * It leaves a picture of the window beside the zip.
 * Any options are passed to Slate.
 */
const options = process.argv.slice(2);
const zip = zipFor(process.platform, process.arch), picture = zip.replace(/zip$/, "png");
const mac = process.platform === "darwin", windows = process.platform === "win32";
const OPEN_WITHIN_MS = 60_000, CLOSE_WITHIN_MS = 20_000;

/** The ways to reach an AI that every shared copy must have. */
const AIS = ["ChatGPT", "GitHub Copilot", "OpenRouter", "Claude", "Gemini", "Kimi", "OpenAI", "DeepSeek"];
/** A page that says "Hello". */
const PDF = "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 99]/Contents 4 0 R/Resources<</Font<</F<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>>>>>>>endobj 4 0 obj<</Length 33>>stream\nBT /F 9 Tf 9 50 Td (Hello) Tj ET \nendstream endobj trailer<</Root 1 0 R>>";

/** Code for Slate's page that asks its server for something, as the screens do. A reply can be empty, and one that takes a while comes line by line. */
const ask = (method: string, path: string, body = "{}", type = "application/json") => `(async () => {
  const reply = await fetch(${JSON.stringify(`/api${path}`)}, ${JSON.stringify({ method, ...(method === "GET" ? {} : { headers: { "content-type": type }, body }) })});
  const last = JSON.parse((await reply.text()).trim().split("\\n").at(-1) || "{}");
  if (!reply.ok || last.error) throw new Error(last.message ?? last.error.message);
  return last.done ?? last;
})()`;

/** Code for Slate's page that opens a topic's only file as a student does, and waits for the words on its page. */
const readPdf = (topic: string) => `(async () => {
  const wait = async (what) => { for (let i = 0; i < 100; i++) { const found = what(); if (found) return found; await new Promise((done) => setTimeout(done, 100)); } throw new Error("The PDF didn't open: " + what); };
  location.hash = "#/t/${topic}/material";
  (await wait(() => document.querySelector(".material-open"))).click();
  await wait(() => document.querySelector(".pdf-pages .textLayer")?.textContent.includes("Hello"));
})()`;

const folder = await mkdtemp(join(tmpdir(), "slate-check-"));
let running: ChildProcess | undefined;
try {
  unpack();
  const first = await openSlate();
  console.log(`Slate opened: "${await first.run("document.title")}"`);
  const stranger = await fetch(`${await first.run("location.origin")}/api/topics`);
  if (stranger.status !== 403) throw new Error(`Another program on this computer got an answer from Slate (${stranger.status}).`);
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

  const second = await openSlate();
  const topics = await second.run<TopicSummary[]>(ask("GET", "/topics"));
  if (topics[0]?.sources !== 1) throw new Error(`The topic wasn't there after opening Slate again: ${JSON.stringify(topics)}`);
  await writeFile(picture, Buffer.from(await second.photograph(), "base64"));
  await second.run(readPdf(topics[0].id));
  await second.close();
  console.log("GitHub's program started, a PDF was read and one was made, Slate closed cleanly, and the topic and its PDF were still there when it was opened again");
} finally {
  running?.kill("SIGKILL");
  await rm(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
}

function unpack(): void {
  if (mac) execFileSync("ditto", ["-x", "-k", zip, folder]);
  else if (windows) execFileSync(join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe"), ["-xf", zip, "-C", folder]);
  else execFileSync("unzip", ["-q", zip, "-d", folder]);
}

interface Page { run<T = string>(code: string): Promise<T>; photograph(): Promise<string> }

async function openSlate(): Promise<Page & { close(): Promise<void> }> {
  const program = join(folder, "Slate", mac ? "Slate.app/Contents/MacOS/Slate" : windows ? "Slate.exe" : "Slate");
  const slate = running = spawn(program, ["--remote-debugging-port=0", `--user-data-dir=${join(folder, "person")}`, ...options], { stdio: ["ignore", "inherit", "pipe"] });
  const ended = new Promise<number | null>((done) => slate.once("exit", done));
  let said = "";
  const debuggerAddress = new Promise<string>((found, fail) => {
    slate.stderr.on("data", (text: Buffer) => {
      said += text;
      const address = /DevTools listening on ws:\/\/([^/]+)/.exec(said)?.[1];
      if (address) found(`http://${address}`);
    });
    void ended.then((code) => fail(new Error(`Slate stopped while it was opening (${code}).\n${said}`)));
    void later(OPEN_WITHIN_MS).then(() => fail(new Error(`Slate didn't open.\n${said}`)));
  });
  const page = await firstScreen(await debuggerAddress);
  return { ...page, close: async () => {
    // Closing the window leaves Slate, except on a Mac.
    if (mac) slate.kill(); else await page.run("window.close()").catch(() => undefined);
    const code = await Promise.race([ended, later(CLOSE_WITHIN_MS).then(() => "too late")]);
    if (code !== 0) throw new Error(`Slate didn't close cleanly (${code}).\n${said}`);
  } };
}

/** A limit that doesn't keep this check running once everything is done. */
function later(ms: number): Promise<void> { return wait(ms, undefined, { ref: false }); }

/** The window, once React has drawn something in it. Until its page has loaded, the window can't answer at all. */
async function firstScreen(address: string): Promise<Page> {
  for (const end = Date.now() + OPEN_WITHIN_MS; Date.now() < end; await wait(250)) {
    const pages = (await (await fetch(`${address}/json/list`)).json()) as { type: string; url: string; webSocketDebuggerUrl: string }[];
    const slates = pages.find(({ type, url }) => type === "page" && url.startsWith("http://127.0.0.1"));
    if (!slates) continue;
    const page = await connect(slates.webSocketDebuggerUrl);
    if (await page.run<boolean>("document.querySelector('#root')?.childElementCount > 0").catch(() => false)) { await wait(1000); return page; }
  }
  throw new Error("Slate opened but never showed its first screen.");
}

/** Chromium's debugger protocol: https://chromedevtools.github.io/devtools-protocol/ */
async function connect(address: string): Promise<Page> {
  const socket = new WebSocket(address);
  await new Promise((open, fail) => { socket.onopen = open; socket.onerror = fail; });
  let last = 0;
  const call = <T>(method: string, params: object) => new Promise<T>((done, fail) => {
    const id = ++last;
    socket.addEventListener("message", ({ data }) => {
      const reply = JSON.parse(String(data));
      if (reply.id !== id) return;
      if (reply.error) fail(new Error(reply.error.message)); else done(reply.result);
    });
    socket.addEventListener("close", () => fail(new Error("The window closed.")));
    socket.send(JSON.stringify({ id, method, params }));
  });
  return {
    run: async <T>(expression: string) => {
      const { result, exceptionDetails } = await call<{ result: { value: T }; exceptionDetails?: { exception?: { description?: string }; text: string } }>("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
      if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
      return result.value;
    },
    photograph: async () => (await call<{ data: string }>("Page.captureScreenshot", { format: "png" })).data,
  };
}
