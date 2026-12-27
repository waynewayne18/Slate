import { createHash, randomUUID } from "node:crypto";
import { once } from "node:events";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { exportJWK, generateKeyPair, SignJWT, type CryptoKey, type JWK } from "jose";
import type { OpenAi } from "../src/connections/chatgpt/oauth.ts";

const SCOPE = "openid profile email offline_access resource.invoke chatgpt.tokens.use.direct", RESOURCE = "https://api.openai.com/v1";
/** Refused by the real API: https://developers.openai.com/siwc/token-sharing-open-source/preview-limitations */
const UNSUPPORTED = ["background", "conversation", "max_output_tokens", "max_tool_calls", "metadata", "moderation", "previous_response_id", "prompt", "temperature", "top_p", "truncation", "user"];

export interface SentRequest { model: string; instructions: string; input: { role: string; content: { type: string; text?: string; image_url?: string }[] }[]; tools?: unknown[]; reasoning?: { effort: string } }
type Reply = (request: SentRequest, response: ServerResponse) => void;

/**
 * Behaves as OpenAI documents its sign-in and API for apps that share a ChatGPT plan, on this computer only.
 * It is strict: a request that leaves something out or adds something is refused, as the real one would.
 */
export class FakeOpenAi {
  private readonly server = createServer((request, response) => {
    this.answer(request, response).catch((error: Error) => json(response, 500, { error: { code: "fake_broke", message: error.message } }));
  });
  private key!: CryptoKey;
  private keys: JWK[] = [];
  private codes = new Map<string, { clientId: string; redirect: string; challenge: string; nonce: string }>();
  private clients = new Set<string>();
  private refreshTokens = new Map<string, "good" | "used">();
  private accessTokens = new Set<string>();
  private issued = 0;

  /** What the student does on the sign-in page. */
  student: "allows" | "cancels" | "allows sign-in only" = "allows";
  /** Changes the next ID tokens, to try what a forged one does. */
  forge: { nonce?: string; key?: CryptoKey; audience?: string } = {};
  tokensLast = 3600;
  /** Makes every call to the token endpoint fail with this. */
  tokenFault?: { status: number; body: object };
  down = false;
  models: object[] = [{ slug: "gpt-big", display_name: "GPT Big", visibility: "list" }, { slug: "gpt-hidden", display_name: "Hidden", visibility: "hide" }, { slug: "gpt-small", display_name: "GPT Small", visibility: "list" }];
  /** One entry for each reply, first to last. The last one is used again. */
  replies: Reply[] = [says("Hello")];

  readonly pages: URLSearchParams[] = [];
  readonly exchanges: URLSearchParams[] = [];
  readonly revoked: string[] = [];
  readonly requests: SentRequest[] = [];

  async start(): Promise<this> {
    const pair = await generateKeyPair("RS256");
    this.key = pair.privateKey;
    this.keys = [{ ...(await exportJWK(pair.publicKey)), kid: "k1", alg: "RS256", use: "sig" }];
    this.server.listen(0, "127.0.0.1");
    await once(this.server, "listening");
    return this;
  }
  stop(): void { this.server.close(); this.server.closeAllConnections(); }
  get address(): string { return `http://127.0.0.1:${(this.server.address() as AddressInfo).port}`; }
  get openAi(): OpenAi { return { auth: this.address, api: `${this.address}/v1` }; }
  get refreshes(): number { return this.exchanges.filter((e) => e.get("grant_type") === "refresh_token").length; }
  /** The student removes Snow Study in ChatGPT's settings. */
  endSessions(): void { this.refreshTokens.clear(); this.accessTokens.clear(); }
  /** The access tokens stop working before their time, but the sign-in itself is fine. */
  dropAccess(): void { this.accessTokens.clear(); }

  private async answer(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const url = new URL(request.url!, this.address);
    let body = "";
    for await (const chunk of request.setEncoding("utf8")) body += chunk;
    if (this.down) return void request.socket.destroy();
    switch (`${request.method} ${url.pathname}`) {
      case "GET /.well-known/openid-configuration": return json(response, 200, { issuer: this.address, jwks_uri: `${this.address}/.well-known/jwks.json`, revocation_endpoint: `${this.address}/revoke` });
      case "GET /.well-known/jwks.json": return json(response, 200, { keys: this.keys });
      case "GET /api/accounts/authorize": return this.signInPage(url.searchParams, response);
      case "POST /api/accounts/oauth/token": return this.tokens(form(request, body), response);
      case "POST /revoke": {
        const fields = form(request, body), token = fields.get("token")!;
        if (fields.get("token_type_hint") !== "refresh_token" || !this.clients.has(fields.get("client_id")!)) return json(response, 400, { error: "invalid_request" });
        this.revoked.push(token);
        this.refreshTokens.delete(token);
        return void response.writeHead(200).end();
      }
    }
    if (!this.accessTokens.has(request.headers.authorization?.replace("Bearer ", "") ?? "")) return json(response, 401, { detail: "Unauthorized" });
    if (url.pathname === "/v1/models") return json(response, 200, { models: this.models });
    if (url.pathname === "/v1/responses") return this.respond(JSON.parse(body), response);
    json(response, 404, {});
  }

  private signInPage(q: URLSearchParams, response: ServerResponse): void {
    this.pages.push(q);
    const isNew = q.get("client_id") === "dynamic_agent_client";
    const wrong = [
      q.get("response_type") !== "code" && "response_type", q.get("scope") !== SCOPE && "scope", q.get("resource") !== RESOURCE && "resource",
      q.get("code_challenge_method") !== "S256" && "code_challenge_method", !q.get("code_challenge") && "code_challenge", !q.get("state") && "state", !q.get("nonce") && "nonce",
      !/^http:\/\/127\.0\.0\.1:\d+\/auth\/callback$/.test(q.get("redirect_uri") ?? "") && "redirect_uri",
      !/^urn:uuid:[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(q.get("ext_agent_host_id") ?? "") && "ext_agent_host_id",
      isNew !== q.has("agent_name_hint") && "agent_name_hint", !isNew && !this.clients.has(q.get("client_id")!) && "client_id",
    ].filter(Boolean);
    if (wrong.length) return void response.writeHead(400).end(`Refused: ${wrong.join(", ")}`);
    const clientId = isNew ? `oaiapp_${this.clients.size + 1}` : q.get("client_id")!, code = randomUUID();
    this.clients.add(clientId);
    this.codes.set(code, { clientId, redirect: q.get("redirect_uri")!, challenge: q.get("code_challenge")!, nonce: q.get("nonce")! });
    const back = new URL(q.get("redirect_uri")!);
    back.search = String(new URLSearchParams(this.student === "cancels" ? { error: "access_denied", state: q.get("state")! } : { code, state: q.get("state")!, ...(isNew ? { client_id: clientId } : {}) }));
    response.writeHead(302, { location: back.href }).end();
  }

  private async tokens(fields: URLSearchParams, response: ServerResponse): Promise<void> {
    this.exchanges.push(fields);
    if (this.tokenFault) return json(response, this.tokenFault.status, this.tokenFault.body);
    const clientId = fields.get("client_id")!;
    if (fields.get("resource") !== RESOURCE || !this.clients.has(clientId)) return json(response, 400, { error: "invalid_client" });
    let nonce: string | undefined;
    if (fields.get("grant_type") === "refresh_token") {
      const old = fields.get("refresh_token")!, state = this.refreshTokens.get(old);
      // Using one twice looks like theft, so everything that came from it ends.
      if (state === "used") { this.endSessions(); return json(response, 401, { error: { code: "refresh_token_reused", message: "Used already" } }); }
      if (!state) return json(response, 400, { error: "invalid_grant", error_description: `${old} is not valid` });
      this.refreshTokens.set(old, "used");
    } else {
      const code = this.codes.get(fields.get("code")!);
      this.codes.delete(fields.get("code")!);
      if (!code || code.clientId !== clientId || code.redirect !== fields.get("redirect_uri") || code.challenge !== createHash("sha256").update(fields.get("code_verifier") ?? "").digest("base64url")) return json(response, 400, { error: "invalid_grant" });
      nonce = code.nonce;
    }
    const n = ++this.issued, access = `access-secret-${n}`, refresh = `refresh-secret-${n}`;
    this.accessTokens = new Set([access]);
    this.refreshTokens.set(refresh, "good");
    const idToken = await new SignJWT({ nonce: this.forge.nonce ?? nonce, email: "sam@example.com", email_verified: true })
      .setProtectedHeader({ alg: "RS256", kid: "k1" }).setIssuer(this.address).setAudience(this.forge.audience ?? clientId).setSubject("user-1").setIssuedAt().setExpirationTime("1h").sign(this.forge.key ?? this.key);
    json(response, 200, { access_token: access, refresh_token: refresh, id_token: idToken, token_type: "Bearer", expires_in: this.tokensLast, scope: this.student === "allows sign-in only" ? "openid profile email offline_access" : SCOPE });
  }

  private respond(request: SentRequest & { store: boolean; stream: boolean }, response: ServerResponse): void {
    const bad = UNSUPPORTED.find((name) => name in request);
    if (bad || request.store !== false || request.stream !== true || !Array.isArray(request.input)) return json(response, 400, { error: { code: "subscription_sharing_unsupported_capability", param: bad ?? "store" } });
    this.requests.push(request);
    (this.replies.length > 1 ? this.replies.shift()! : this.replies[0]!)(request, response);
  }
}

const form = (request: IncomingMessage, body: string) => {
  if (!request.headers["content-type"]?.startsWith("application/x-www-form-urlencoded")) throw new Error("Not a form");
  return new URLSearchParams(body);
};
function json(response: ServerResponse, status: number, body: object): void { response.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body)); }

/** Sends these events as a stream. Leaving out `response.completed` is what a dropped connection looks like. */
export const sends = (...events: object[]): Reply => (_request, response) => {
  response.writeHead(200, { "content-type": "text/event-stream" });
  for (const event of events) response.write(`event: ${(event as { type: string }).type}\ndata: ${JSON.stringify(event)}\n\n`);
  response.end();
};
export const words = (text: string) => (text.match(/\S+\s*/g) ?? []).map((delta) => ({ type: "response.output_text.delta", delta }));
export const says = (text: string): Reply => sends({ type: "response.created", response: {} }, ...words(text), { type: "response.completed", response: { status: "completed" } });
export const refuses = (status: number, body: object): Reply => (_request, response) => json(response, status, body);
