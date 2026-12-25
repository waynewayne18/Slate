import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import { AiError, type AiProvider, type AiRequest, type ImageInput } from "./provider.ts";

type Beta = Anthropic.Beta.Messages.MessageCreateParamsNonStreaming;
const MAX_TOKENS = 64_000;
const MAX_WEB_TURNS = 5;

export class ApiKeyProvider implements AiProvider {
  private readonly client: Anthropic;
  constructor(apiKey: string, private readonly model: string) { this.client = new Anthropic({ apiKey }); }

  async generate<T extends z.ZodType>(request: AiRequest & { schema: T }): Promise<z.infer<T>> {
    const message = await this.run(() => this.client.beta.messages.stream({
      ...this.base(request),
      output_config: { effort: request.effort ?? "medium", format: betaZodOutputFormat(request.schema) },
    }).finalMessage());
    checkStop(message.stop_reason);
    const parsed = request.schema.safeParse(message.parsed_output);
    if (!parsed.success) throw new AiError("Claude's reply didn't have the expected shape.", "output");
    return parsed.data;
  }

  async text(request: AiRequest & { web?: boolean; images?: ImageInput[]; onText?: (chunk: string) => void }): Promise<string> {
    const params = this.base(request, request.images);
    let out = "";
    for (let turn = 0; turn < MAX_WEB_TURNS; turn++) {
      const message = await this.run(() => {
        const stream = this.client.beta.messages.stream({
          ...params,
          output_config: { effort: request.effort ?? "medium" },
          ...(request.web ? { tools: [{ type: "web_search_20260318" as const, name: "web_search" as const, max_uses: 5 }] } : {}),
        });
        if (request.onText) stream.on("text", request.onText);
        return stream.finalMessage();
      });
      out += message.content.map((b) => (b.type === "text" ? b.text : "")).join("");
      if (message.stop_reason !== "pause_turn") { checkStop(message.stop_reason); return out; }
      params.messages = [...params.messages, { role: "assistant", content: message.content }];
    }
    throw new AiError("The web search took too many turns.", "output");
  }

  private base(request: AiRequest, images: ImageInput[] = []): Pick<Beta, "model" | "max_tokens" | "system" | "messages" | "betas" | "fallbacks"> {
    return {
      model: this.model,
      max_tokens: MAX_TOKENS,
      system: request.system,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      messages: [{
        role: "user",
        content: [
          ...images.map((i) => ({ type: "image" as const, source: { type: "base64" as const, media_type: i.mediaType, data: i.data.toString("base64") } })),
          ...(request.material ? [{ type: "text" as const, text: request.material, cache_control: { type: "ephemeral" as const } }] : []),
          { type: "text" as const, text: request.prompt },
        ],
      }],
    };
  }

  private async run<T>(call: () => Promise<T>): Promise<T> {
    try {
      return await call();
    } catch (error) {
      if (error instanceof AiError) throw error;
      if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) throw new AiError("That API key was not accepted.", "auth");
      if (error instanceof Anthropic.RateLimitError) throw new AiError("The API rate limit was reached. Try again shortly.", "limit");
      if (error instanceof Anthropic.APIConnectionError) throw new AiError("Couldn't reach the Claude API.", "unavailable");
      if (error instanceof Anthropic.APIError) throw new AiError(`The Claude API returned an error: ${error.message}`, "unavailable");
      if (error instanceof SyntaxError || error instanceof Anthropic.AnthropicError) throw new AiError("Claude's reply was cut off or malformed.", "output");
      throw error;
    }
  }
}

function checkStop(reason: string | null): void {
  if (reason === "end_turn") return;
  if (reason === "refusal") throw new AiError("Claude declined to answer this.", "refused");
  throw new AiError(`Claude's reply stopped early (${reason}).`, "output");
}
