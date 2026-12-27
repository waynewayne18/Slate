import { setTimeout as wait } from "node:timers/promises";

/** Snow Study's window, reached from outside through Chromium's debugger. */
export interface Page { run<T = string>(code: string): Promise<T>; photograph(): Promise<string> }
export const OPEN_WITHIN_MS = 60_000;

/** A limit that doesn't keep a check running once everything is done. */
export function later(ms: number): Promise<void> { return wait(ms, undefined, { ref: false }); }

/** Code for Snow Study's page that asks its server for something, as the screens do. A reply can be empty, and one that takes a while comes line by line. */
export const ask = (method: string, path: string, body = "{}", type = "application/json") => `(async () => {
  const reply = await fetch(${JSON.stringify(`/api${path}`)}, ${JSON.stringify({ method, ...(method === "GET" ? {} : { headers: { "content-type": type }, body }) })});
  const last = JSON.parse((await reply.text()).trim().split("\\n").at(-1) || "{}");
  if (!reply.ok || last.error) throw new Error(last.message ?? last.error.message);
  return last.done ?? last;
})()`;

/** The window, once React has drawn something in it. Until its page has loaded, the window can't answer at all. */
export async function firstScreen(address: string): Promise<Page> {
  for (const end = Date.now() + OPEN_WITHIN_MS; Date.now() < end; await wait(250)) {
    const pages = (await fetch(`${address}/json/list`).then((reply) => reply.json(), () => [])) as { type: string; url: string; webSocketDebuggerUrl: string }[];
    const snows = pages.find(({ type, url }) => type === "page" && url.startsWith("http://127.0.0.1"));
    if (!snows) continue;
    const page = await connect(snows.webSocketDebuggerUrl);
    if (await page.run<boolean>("document.querySelector('#root')?.childElementCount > 0").catch(() => false)) { await wait(1000); return page; }
  }
  throw new Error("Snow Study opened but never showed its first screen.");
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
