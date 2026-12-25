import { createHash, randomBytes } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { SlateError } from "@slate/shared";
import type { SignIn } from "../sign-ins.ts";
import type { SavedAccount } from "./account.ts";
import { closingPage } from "./closing-page.ts";
import { checkIdToken, PLAN_SCOPE, requestTokens, RESOURCE, revoke, SCOPE, type OpenAi } from "./oauth.ts";

/** Only the port may change between sign-ins: OpenAI compares the rest. It also wants 127.0.0.1 and not localhost. */
const CALLBACK = "/auth/callback";
/** Asks OpenAI to register this copy of Slate. The browser brings back the client ID it was given. */
const NEW_CLIENT = "dynamic_agent_client";

export interface SignInOptions {
  openAi: OpenAi;
  hostId: string;
  /** Set when the same account is signing in again. */
  known?: SavedAccount;
  /** Called when everything has been checked, before the browser is told that it worked. */
  save(account: SavedAccount): Promise<void>;
}

/** Waits on this computer for the browser to come back from OpenAI's sign-in page. */
export async function startSignIn({ openAi, hostId, known, save }: SignInOptions): Promise<SignIn> {
  const state = random(), nonce = random(), verifier = random();
  const { promise: finished, resolve, reject } = Promise.withResolvers<void>();
  const stopped = new AbortController();
  let answer: Promise<string> | undefined;

  const server = createServer(async (request, response) => {
    const reply = URL.parse(request.url ?? "", "http://127.0.0.1");
    if (reply?.pathname !== CALLBACK) return void response.writeHead(404).end();
    const send = (status: number, page: string) => void response.writeHead(status, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "referrer-policy": "no-referrer", "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'", connection: "close" }).end(page);
    // Any program or web page can call this address. One that doesn't know our state is turned away, and the real sign-in can still finish.
    if (reply.searchParams.get("state") !== state) return send(400, closingPage("This isn't the sign-in Slate is waiting for", "Go back to Slate and press the button again."));
    // A page that is loaded twice gets the same answer, because the code in it works once.
    answer ??= finish(reply.searchParams).then(
      () => { server.close(); resolve(); return closingPage("You're signed in", "Close this page and go back to Slate."); },
      (error: unknown) => { const why = explain(error); server.close(); reject(why); return closingPage("Nothing was connected", why.message); },
    );
    send(200, await answer);
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const redirect = `http://127.0.0.1:${(server.address() as AddressInfo).port}${CALLBACK}`;
  const cancel = (why: string) => { stopped.abort(); server.close(); server.closeAllConnections(); reject(new SlateError(why, "auth")); };

  const finish = async (reply: URLSearchParams): Promise<void> => {
    if (reply.get("error") === "access_denied") throw new SlateError("The sign-in was cancelled, so nothing was connected.", "auth");
    const code = reply.get("code"), clientId = reply.get("client_id") ?? known?.clientId;
    if (!code || !clientId || (known && clientId !== known.clientId)) throw new Error("This reply can't be used.");
    const { access_token: access, refresh_token: refresh, id_token: idToken, expires_in, scope } = await requestTokens(openAi, { grant_type: "authorization_code", client_id: clientId, code, code_verifier: verifier, redirect_uri: redirect });
    try {
      if (!idToken || !refresh) throw new Error("A token is missing.");
      const email = await checkIdToken(openAi, idToken, clientId, nonce);
      if (!scope.split(" ").includes(PLAN_SCOPE)) throw new SlateError("ChatGPT signed you in, but Slate wasn't allowed to use your plan. Try again and allow it on ChatGPT's page.", "auth");
      stopped.signal.throwIfAborted();
      await save({ clientId, idToken, ...(email ? { email } : {}), tokens: { access, refresh, expiresAt: Date.now() + expires_in * 1000 } });
    } catch (error) {
      // Nothing will use these tokens, so they shouldn't stay valid.
      if (refresh) void revoke(openAi, clientId, refresh);
      throw error;
    }
  };

  const query = new URLSearchParams({
    ...(known ? { client_id: known.clientId, id_token_hint: known.idToken } : { client_id: NEW_CLIENT, agent_name_hint: "Slate" }),
    ext_agent_host_id: hostId, response_type: "code", redirect_uri: redirect, scope: SCOPE, resource: RESOURCE, state, nonce,
    code_challenge_method: "S256", code_challenge: createHash("sha256").update(verifier).digest("base64url"),
  });
  return { url: `${openAi.auth}/api/accounts/authorize?${query}`, finished, cancel };
}

const random = () => randomBytes(32).toString("base64url");
/** Only `SlateError` is written for the student. What went wrong otherwise is OpenAI's or ours, and trying again is all they can do. */
const explain = (error: unknown) => (error instanceof SlateError ? error : new SlateError("The sign-in didn't work, so nothing was connected. Try again.", "auth"));
