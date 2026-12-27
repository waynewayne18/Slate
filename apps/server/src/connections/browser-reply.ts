import { createHash, randomBytes } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { SnowError } from "@snow/shared";
import { closingPage } from "./closing-page.ts";
import type { SignIn } from "./sign-ins.ts";

export interface BrowserReplyOptions {
  /** The name of this computer that the company wants to see in the address. */
  host: "127.0.0.1" | "localhost";
  path: string;
  /** Turns the company's reply into a saved sign-in. The browser is told that it worked only after this. */
  finish(reply: URLSearchParams): Promise<void>;
}
export interface BrowserReply extends Omit<SignIn, "url"> {
  /** Where the company's page sends the browser. */
  readonly redirect: string;
  /** Goes to the company's page and has to come back with the reply. */
  readonly state: string;
  /** Proves that whoever asked for the sign-in is also the one who finishes it. Only `challenge`, which is made from it, is in the page's address. */
  readonly verifier: string;
  readonly challenge: string;
  /** Set once the sign-in has been given up. */
  readonly stopped: AbortSignal;
}

/** Waits on this computer for the browser to come back from a company's sign-in page. */
export async function awaitBrowser({ host, path, finish }: BrowserReplyOptions): Promise<BrowserReply> {
  const state = random(), verifier = random();
  const { promise: finished, resolve, reject } = Promise.withResolvers<void>();
  const stopped = new AbortController();
  let answer: Promise<string> | undefined;

  const server = createServer(async (request, response) => {
    const reply = URL.parse(request.url ?? "", "http://127.0.0.1");
    if (reply?.pathname !== path) return void response.writeHead(404).end();
    const send = (status: number, page: string) => void response.writeHead(status, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "referrer-policy": "no-referrer", "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'", connection: "close" }).end(page);
    // Any program or web page can call this address. One that doesn't know our state is turned away, and the real sign-in can still finish.
    if (reply.searchParams.get("state") !== state) return send(400, closingPage("This isn't the sign-in Snow Study is waiting for", "Go back to Snow Study and press the button again."));
    // A page that is loaded twice gets the same answer, because the code in it works once.
    answer ??= finish(reply.searchParams).then(
      () => { server.close(); resolve(); return closingPage("You're signed in", "Close this page and go back to Snow Study."); },
      (error: unknown) => { const why = explain(error); server.close(); reject(why); return closingPage("Nothing was connected", why.message); },
    );
    send(200, await answer);
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return {
    state, verifier, finished, stopped: stopped.signal,
    challenge: createHash("sha256").update(verifier).digest("base64url"),
    redirect: `http://${host}:${(server.address() as AddressInfo).port}${path}`,
    cancel: (why) => { stopped.abort(); server.close(); server.closeAllConnections(); reject(new SnowError(why, "auth")); },
  };
}

export const random = () => randomBytes(32).toString("base64url");
/** Only `SnowError` is written for the student. What went wrong otherwise is the company's or ours, and trying again is all they can do. */
const explain = (error: unknown) => (error instanceof SnowError ? error : new SnowError("The sign-in didn't work, so nothing was connected. Try again.", "auth"));
