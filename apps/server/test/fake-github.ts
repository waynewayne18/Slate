import { once } from "node:events";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { createServer as createSecureServer } from "node:https";
import type { AddressInfo } from "node:net";
import { zstdDecompressSync } from "node:zlib";
import { certificateFor } from "./certificate.ts";

const API = "api.individual.githubcopilot.com";
/** Where the runtime goes when GitHub hasn't told it which address the account has. */
const COMMON_API = "api.githubcopilot.com";
const { authority, ...certificate } = certificateFor("github.com", "api.github.com", API, COMMON_API);
/** The certificate that a program must trust to talk to a `FakeGitHub`. */
export { authority };
/** Looks like GitHub's tokens, so that whatever recognises those sees one. */
export const TOKEN = `gho_${"Fake".repeat(9)}`;

export interface SentChat { model: string; messages: { role: string; content: string | { type: string; text?: string; image_url?: { url: string } }[] }[]; tools?: unknown[]; reasoning_effort?: string }
type Reply = (response: ServerResponse) => void;

export const model = (id: string, name: string, { tokens = 128_000, more = {}, ...supports }: { tokens?: number; more?: object; vision?: boolean; reasoning_effort?: string[] } = {}) => ({
  id, name, object: "model", vendor: "OpenAI", version: id, preview: false, model_picker_enabled: true, policy: { state: "enabled", terms: "" }, supported_endpoints: ["/chat/completions"], billing: { is_premium: false, multiplier: 0 },
  capabilities: { family: id, object: "model_capabilities", type: "chat", tokenizer: "o200k_base", limits: { max_context_window_tokens: tokens, max_prompt_tokens: tokens * 0.8, max_output_tokens: tokens * 0.2 }, supports: { streaming: true, ...supports } }, ...more,
});

/**
 * GitHub on this computer. It is the proxy that the real Copilot runtime is told to use, so whatever address the runtime asks for ends here and nothing reaches the network.
 */
export class FakeGitHub {
  private readonly github = createSecureServer(certificate, (request, response) => {
    this.answer(request, response).catch((error: Error) => json(response, 500, { message: `The fake broke: ${error.message}` }));
  });
  private readonly proxy = createServer().on("connect", ({ url }, socket) => {
    this.hosts.add(url!.replace(":443", ""));
    socket.on("error", () => { /* The runtime was stopped. */ });
    if (this.down) return void socket.destroy();
    socket.write("HTTP/1.1 200 OK\r\n\r\n");
    this.github.emit("connection", socket);
  });

  /** What the student does on the sign-in page. */
  student: "allows" | "cancels" | "takes too long" = "allows";
  /** What GitHub says when it is asked about the account. */
  account: { status: number; body: object } = { status: 200, body: { login: "sam-student", copilot_plan: "individual", chat_enabled: true, endpoints: { api: `https://${API}` }, quota_snapshots: {} } };
  models: object[] = [];
  /** GitHub picks the model, which is all that the free plans have. */
  auto = false;
  /** One entry for each reply, first to last. The last one is used again. */
  replies: Reply[] = [says("Hello")];
  revoked = false;
  down = false;

  readonly hosts = new Set<string>();
  readonly tokens = new Set<string>();
  readonly chats: SentChat[] = [];

  async start(): Promise<this> {
    this.proxy.listen(0, "127.0.0.1");
    await once(this.proxy, "listening");
    return this;
  }
  stop(): void { this.proxy.close(); this.proxy.closeAllConnections(); this.github.closeAllConnections(); }
  get address(): string { return `http://127.0.0.1:${(this.proxy.address() as AddressInfo).port}`; }

  /** The student's browser. It goes where GitHub's sign-in page would send it, and shows what it ends on. */
  async browse(url: string): Promise<string> {
    const { origin, pathname, searchParams } = new URL(url);
    if (origin + pathname !== "https://github.com/login/oauth/authorize") throw new Error("That isn't GitHub's sign-in page.");
    const back = new URL(searchParams.get("redirect_uri")!), state = searchParams.get("state")!;
    back.search = String(new URLSearchParams(this.student === "cancels" ? { error: "access_denied", state } : { code: this.student, state }));
    return (await fetch(back)).text();
  }

  private async answer(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(chunk as Buffer);
    const sent = Buffer.concat(chunks), body = (request.headers["content-encoding"] === "zstd" ? zstdDecompressSync(sent) : sent).toString("utf8");
    const { pathname } = new URL(request.url!, "https://github.com"), place = `${request.headers.host}${pathname}`;
    if (place === "github.com/login/oauth/access_token") return json(response, 200, body.includes("takes") ? { error: "bad_verification_code", error_description: "PRIVATE" } : { access_token: TOKEN, token_type: "bearer", scope: "read:user" });
    this.tokens.add(request.headers.authorization?.split(" ")[1] ?? "none");
    if (this.revoked) return json(response, 401, { message: "PRIVATE Bad credentials" });
    switch (place) {
      case "api.github.com/copilot_internal/user": return json(response, this.account.status, this.account.body);
      case `${API}/meta`: return json(response, 200, { models: { object: "list", data: this.models }, ...(this.auto ? { auto: { default_tier: "balance", tiers: [{ id: "balance", display_name: "Balance", description: "", type: "auto", status: { enabled: true } }] } } : {}) });
      case `${API}/auto`: return json(response, 200, { selected_model: { id: "gpt-picked" }, session_token: "picked-by-github" });
      case `${API}/chat/completions`:
        if (this.auto && request.headers["copilot-session-token"] !== "picked-by-github") return json(response, 400, {});
        this.chats.push(JSON.parse(body));
        return (this.replies.length > 1 ? this.replies.shift()! : this.replies[0]!)(response);
    }
    json(response, 404, { message: "Not Found" });
  }
}

const json = (response: ServerResponse, status: number, body: object) => void response.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
const event = (content: string, finish_reason: string | null = null) => `data: ${JSON.stringify({ id: "1", object: "chat.completion.chunk", created: 1, model: "gpt", choices: [{ index: 0, delta: { content }, finish_reason }] })}\n\n`;
/** Sends a reply word by word. */
export const says = (text: string, finish = "stop"): Reply => (response) => {
  response.writeHead(200, { "content-type": "text/event-stream" });
  for (const word of text.match(/\s*\S+\s*/g) ?? []) response.write(event(word));
  response.end(`${event("", finish)}data: [DONE]\n\n`);
};
/** The header stops the runtime from trying again for most of a minute. */
export const refuses = (status: number, code: string): Reply => (response) => json(response.setHeader("x-should-retry", "false"), status, { error: { code, message: "PRIVATE" } });
/** The connection is lost in the middle. */
export const breaksOff: Reply = (response) => { response.writeHead(200, { "content-type": "text/event-stream" }).write(event("Half a"), () => response.destroy()); };
