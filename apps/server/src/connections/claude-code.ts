import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { z } from "zod";
import { AiError, type AiProvider, type AiRequest, type ImageInput } from "./provider.ts";

const TIMEOUT_MS = 20 * 60_000;
const Reply = z.object({ is_error: z.boolean(), result: z.string().optional(), structured_output: z.unknown().optional(), api_error_status: z.number().nullish() });

export type RunCli = (args: string[], stdin: string, cwd: string, onLine?: (line: string) => void) => Promise<string>;

/**
 * Uses the Claude Code already installed and signed in on this computer, so usage counts towards the owner's plan.
 * The app never sees or stores that sign-in. Claude Code runs with no tools except the ones a request needs.
 */
export class ClaudeCodeProvider implements AiProvider {
  constructor(private readonly model: string, private readonly run: RunCli = runClaude) {}

  async generate<T extends z.ZodType>(request: AiRequest & { schema: T }): Promise<z.infer<T>> {
    const schema = JSON.stringify(z.toJSONSchema(request.schema));
    const reply = await this.call(request, ["--output-format", "json", "--tools", "", "--json-schema", schema]);
    const parsed = request.schema.safeParse(reply.structured_output);
    if (!parsed.success) throw new AiError("Claude's reply didn't have the expected shape.", "output");
    return parsed.data;
  }

  async text(request: AiRequest & { web?: boolean; images?: ImageInput[]; onText?: (chunk: string) => void }): Promise<string> {
    const tools = [...(request.web ? ["WebSearch"] : []), ...(request.images?.length ? ["Read"] : [])].join(",");
    const args = ["--output-format", "stream-json", "--verbose", "--include-partial-messages", "--tools", tools];
    if (tools) args.push("--allowedTools", tools);
    const reply = await this.call(request, args, request.images, request.onText);
    return reply.result ?? "";
  }

  private async call(request: AiRequest, args: string[], images: ImageInput[] = [], onText?: (chunk: string) => void): Promise<z.infer<typeof Reply>> {
    const cwd = await mkdtemp(join(tmpdir(), "study-app-"));
    try {
      const names = images.map((image, i) => `image-${i + 1}.${image.mediaType.split("/")[1]}`);
      await Promise.all(images.map((image, i) => writeFile(join(cwd, names[i]!), image.data)));
      const stdin = [names.length ? `Read these image files first: ${names.join(", ")}` : "", request.material ?? "", request.prompt].filter(Boolean).join("\n\n");
      const common = ["-p", "--model", this.model, "--effort", request.effort ?? "medium", "--system-prompt", request.system,
        "--setting-sources", "", "--strict-mcp-config", "--no-session-persistence"];
      const output = await this.run([...common, ...args], stdin, cwd, onText && ((line) => {
        const chunk = textDelta(line);
        if (chunk) onText(chunk);
      }));
      const parsed = Reply.safeParse(lastJson(output));
      if (!parsed.success) throw new AiError("Claude Code gave no usable reply.", "output");
      if (parsed.data.is_error) throw toError(parsed.data.result ?? "Claude Code reported an error.");
      return parsed.data;
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  }
}

function toError(message: string): AiError {
  if (/auth|sign|log ?in/i.test(message)) return new AiError("Claude Code isn't signed in. Run `claude` in a terminal and sign in, then try again.", "auth");
  if (/limit/i.test(message)) return new AiError(message, "limit");
  return new AiError(message, "unavailable");
}

function lastJson(output: string): unknown {
  for (const line of output.trim().split("\n").reverse()) {
    try { return JSON.parse(line); } catch { /* not a JSON line */ }
  }
  return undefined;
}

function textDelta(line: string): string | undefined {
  try {
    const e = JSON.parse(line);
    return e.type === "stream_event" && e.event?.delta?.type === "text_delta" ? e.event.delta.text : undefined;
  } catch { return undefined; }
}

const runClaude: RunCli = (args, stdin, cwd, onLine) => new Promise((resolve, reject) => {
  // Without these removed, Claude Code would bill an API key instead of using the plan.
  const { ANTHROPIC_API_KEY: _key, ANTHROPIC_AUTH_TOKEN: _token, ...env } = process.env;
  const child = spawn("claude", args, { cwd, env, stdio: ["pipe", "pipe", "pipe"], timeout: TIMEOUT_MS });
  let out = "", err = "", pending = "";
  child.stdout.setEncoding("utf8").on("data", (chunk: string) => {
    out += chunk;
    if (!onLine) return;
    const lines = (pending + chunk).split("\n");
    pending = lines.pop() ?? "";
    lines.forEach(onLine);
  });
  child.stderr.setEncoding("utf8").on("data", (chunk: string) => { err += chunk; });
  child.on("error", (e: NodeJS.ErrnoException) => reject(new AiError(e.code === "ENOENT" ? "Claude Code isn't installed on this computer." : e.message, "unavailable")));
  child.on("close", (_code, signal) => {
    if (signal) reject(new AiError("Claude Code took too long and was stopped.", "unavailable"));
    else if (out.trim()) resolve(out);
    else reject(new AiError(err.trim() || "Claude Code stopped without replying.", "unavailable"));
  });
  child.stdin.on("error", () => { /* reported by close */ });
  child.stdin.end(stdin);
});
