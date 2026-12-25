import { setTimeout as sleep } from "node:timers/promises";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { SlateError } from "@slate/shared";
import { z } from "zod";

/**
 * Talks to OpenAI's sign-in server, as described for open-source apps that run on the student's own computer:
 * https://developers.openai.com/siwc/token-sharing-open-source/sign-in
 */

/** Where ChatGPT's sign-in and models are. Tests use a server of their own. */
export interface OpenAi { auth: string; api: string }
export const OPENAI: OpenAi = { auth: "https://auth.openai.com", api: "https://api.openai.com/v1" };

/** The names of the thing the tokens are for and of what they allow. These are fixed words, not addresses to call. */
export const RESOURCE = "https://api.openai.com/v1";
export const PLAN_SCOPE = "chatgpt.tokens.use.direct";
export const SCOPE = `openid profile email offline_access resource.invoke ${PLAN_SCOPE}`;

const Tokens = z.object({ access_token: z.string(), refresh_token: z.string().optional(), id_token: z.string().optional(), expires_in: z.number(), scope: z.string().default("") });
const Discovery = z.object({ jwks_uri: z.string(), revocation_endpoint: z.string() });
const Refusal = z.object({ error: z.union([z.string(), z.object({ code: z.string() }).transform((e) => e.code)]) });

/** The sign-in server said no. Only its short code is kept, because the rest of a reply could hold something private. */
export class SignInRefused extends Error {
  constructor(readonly code: string) { super("The sign-in server said no."); }
}

export async function requestTokens(openAi: OpenAi, fields: Record<string, string>): Promise<z.infer<typeof Tokens>> {
  const response = await post(`${openAi.auth}/api/accounts/oauth/token`, { ...fields, resource: RESOURCE });
  const reply: unknown = await response.json().catch(() => undefined);
  const refusal = Refusal.safeParse(reply);
  if (!response.ok && refusal.success) throw new SignInRefused(refusal.data.error);
  const tokens = Tokens.safeParse(reply);
  if (!response.ok || !tokens.success) throw new SlateError("ChatGPT's sign-in isn't working right now. Try again in a few minutes.", "unavailable");
  return tokens.data;
}

/** Checks that an ID token was made by OpenAI, for this app and for this sign-in, and returns the student's email address. */
export async function checkIdToken(openAi: OpenAi, idToken: string, clientId: string, nonce: string): Promise<string | undefined> {
  const keys = createRemoteJWKSet(new URL((await discover(openAi)).jwks_uri));
  const { payload } = await jwtVerify(idToken, keys, { issuer: openAi.auth, audience: clientId, algorithms: ["RS256"], clockTolerance: 5, requiredClaims: ["sub", "iat", "exp"] });
  if (payload.nonce !== nonce) throw new Error("The ID token belongs to another sign-in.");
  return typeof payload.email === "string" ? payload.email : undefined;
}

/** Ends the sign-in on OpenAI's side. False means that it couldn't be confirmed. */
export async function revoke(openAi: OpenAi, clientId: string, refreshToken: string): Promise<boolean> {
  for (const wait of [0, 1_000]) {
    await sleep(wait);
    try {
      const response = await post((await discover(openAi)).revocation_endpoint, { token: refreshToken, token_type_hint: "refresh_token", client_id: clientId });
      if (response.status < 500) return response.ok;
    } catch { /* one more try, then the student is told */ }
  }
  return false;
}

const discover = async (openAi: OpenAi) => Discovery.parse(await (await send(`${openAi.auth}/.well-known/openid-configuration`)).json());
const post = (url: string, fields: Record<string, string>) => send(url, { method: "POST", body: new URLSearchParams(fields) });

/** Redirects are refused, so a token can't be passed on to another address. */
async function send(url: string, init?: RequestInit): Promise<Response> {
  try { return await fetch(url, { ...init, redirect: "error", signal: AbortSignal.timeout(20_000) }); }
  catch { throw new SlateError("Couldn't reach ChatGPT. Check your internet connection and try again.", "unavailable"); }
}
