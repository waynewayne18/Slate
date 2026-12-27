import { totalmem } from "node:os";
import { SnowError } from "@snow/shared";
import type { AiProvider, AiRequest, TextRequest } from "@snow/core";
import { z } from "zod";
import { HeadStart } from "../head-start.ts";
import { runClaude, type Result } from "./run.ts";

export interface ClaudeCodeOptions {
  program: string;
  model: string;
  stop: AbortSignal;
  /** What is under way, so that Snow Study can wait until each has cleared up after itself. */
  running: Set<Promise<unknown>>;
}

const GB = 1024 ** 3;

/** Every request starts the program afresh with no tools, or with web search alone. */
export class ClaudeCode implements AiProvider {
  /** Each one takes 100 to 200 MB, so a computer with 8 GB of memory runs four and one with 16 GB runs eight. */
  readonly atOnce = Math.max(2, Math.min(8, Math.floor(totalmem() / (2 * GB))));
  private readonly headStart = new HeadStart();
  constructor(private readonly options: ClaudeCodeOptions) {}

  async generate<T extends z.ZodType>({ schema, ...request }: AiRequest & { schema: T }): Promise<z.infer<T>> {
    const { $schema: _version, ...shape } = z.toJSONSchema(schema, { target: "draft-7" });
    const reply = schema.safeParse((await this.ask(request, ["--tools", "", "--json-schema", JSON.stringify(shape)])).structured_output);
    if (!reply.success) throw new SnowError("Claude's reply couldn't be used. Try again.", "output");
    return reply.data;
  }

  async text(request: TextRequest): Promise<string> {
    return (await this.ask(request, request.web ? ["--tools", "WebSearch", "--allowedTools", "WebSearch"] : ["--tools", ""])).result;
  }

  private ask(request: TextRequest, args: string[]): Promise<Result> {
    const beginning = request.material ? JSON.stringify([request.system, request.effort, args, request.material]) : "";
    return this.headStart.run(beginning, (begun) => this.askNow(request, args, begun));
  }

  private async askNow(request: TextRequest, args: string[], begun: () => void): Promise<Result> {
    // Claude allows four caching marks in a request. Claude Code sets three itself, and more once a search or a correction adds turns.
    let result = await this.run(request, args, !request.web, begun);
    if (result.api_error_status === 400 && !request.web) result = await this.run(request, args, false, begun);
    if (result.is_error) throw explain(result);
    return result;
  }

  private run({ system, material, prompt, effort = "medium", images = [], onText }: TextRequest, args: string[], mark: boolean, onBegun: () => void): Promise<Result> {
    const { program, model, stop, running } = this.options;
    const reply = runClaude({
      program, system, stop, onBegun, args: ["--model", model, "--effort", effort, ...args], ...(onText ? { onText } : {}),
      content: [
        // The mark lets the next request reuse the material, instead of spending the plan on reading it again.
        ...(material ? [{ type: "text", text: material, ...(mark ? { cache_control: { type: "ephemeral" } } : {}) }] : []),
        ...images.map(({ mediaType, data }) => ({ type: "image", source: { type: "base64", media_type: mediaType, data: Buffer.from(data).toString("base64") } })),
        { type: "text", text: prompt },
      ],
    });
    running.add(reply);
    return reply.finally(() => running.delete(reply));
  }
}

function explain({ result, errors, stop_reason, api_error, api_error_status: status }: Result): SnowError {
  const words = result || errors.join(" ") || "nothing more";
  if (stop_reason === "refusal") return new SnowError("Claude declined this one. Try asking for it in another way or choose another model in Settings.", "refused");
  if (api_error === "prompt_too_long") return new SnowError("This topic has more material than Claude can read at once. Move some of it into another topic.", "invalid");
  if (api_error === "no_credential" || status === 401 || status === 403) return new SnowError("Claude Code isn't signed in any more. Open a terminal, run claude and sign in, then try again.", "auth");
  if (status === 429) return new SnowError(`You've reached a limit on your Claude plan. Claude Code said: ${words}`, "limit");
  return new SnowError(`Claude Code couldn't finish this. Try again in a few minutes. It said: ${words}`, "unavailable");
}
