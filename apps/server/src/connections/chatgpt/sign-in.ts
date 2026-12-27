import { SnowError } from "@snow/shared";
import { awaitBrowser, random } from "../browser-reply.ts";
import type { SignIn } from "../sign-ins.ts";
import type { SavedAccount } from "./account.ts";
import { checkIdToken, PLAN_SCOPE, requestTokens, RESOURCE, revoke, SCOPE, type OpenAi } from "./oauth.ts";

/** Asks OpenAI to register this copy of Snow Study. The browser brings back the client ID it was given. */
const NEW_CLIENT = "dynamic_agent_client";

export interface SignInOptions {
  openAi: OpenAi;
  hostId: string;
  /** Set when the same account is signing in again. */
  known?: SavedAccount;
  /** Called when everything has been checked, before the browser is told that it worked. */
  save(account: SavedAccount): Promise<void>;
}

/** Opens OpenAI's sign-in page and waits for the browser to come back from it. */
export async function startSignIn({ openAi, hostId, known, save }: SignInOptions): Promise<SignIn> {
  const nonce = random();
  const finish = async (reply: URLSearchParams): Promise<void> => {
    if (reply.get("error") === "access_denied") throw new SnowError("The sign-in was cancelled, so nothing was connected.", "auth");
    const code = reply.get("code"), clientId = reply.get("client_id") ?? known?.clientId;
    if (!code || !clientId || (known && clientId !== known.clientId)) throw new Error("This reply can't be used.");
    const { access_token: access, refresh_token: refresh, id_token: idToken, expires_in, scope } = await requestTokens(openAi, { grant_type: "authorization_code", client_id: clientId, code, code_verifier: browser.verifier, redirect_uri: browser.redirect });
    try {
      if (!idToken || !refresh) throw new Error("A token is missing.");
      const email = await checkIdToken(openAi, idToken, clientId, nonce);
      if (!scope.split(" ").includes(PLAN_SCOPE)) throw new SnowError("ChatGPT signed you in, but Snow Study wasn't allowed to use your plan. Try again and allow it on ChatGPT's page.", "auth");
      browser.stopped.throwIfAborted();
      await save({ clientId, idToken, ...(email ? { email } : {}), tokens: { access, refresh, expiresAt: Date.now() + expires_in * 1000 } });
    } catch (error) {
      // Nothing will use these tokens, so they shouldn't stay valid.
      if (refresh) void revoke(openAi, clientId, refresh);
      throw error;
    }
  };
  // Only the port may change between sign-ins: OpenAI compares the rest. It also wants 127.0.0.1 and not localhost.
  const browser = await awaitBrowser({ host: "127.0.0.1", path: "/auth/callback", finish });
  const query = new URLSearchParams({
    ...(known ? { client_id: known.clientId, id_token_hint: known.idToken } : { client_id: NEW_CLIENT, agent_name_hint: "Snow Study" }),
    ext_agent_host_id: hostId, response_type: "code", redirect_uri: browser.redirect, scope: SCOPE, resource: RESOURCE, state: browser.state, nonce,
    code_challenge_method: "S256", code_challenge: browser.challenge,
  });
  return { url: `${openAi.auth}/api/accounts/authorize?${query}`, finished: browser.finished, cancel: browser.cancel };
}
