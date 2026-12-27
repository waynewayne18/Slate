import type Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { BetaContentBlock, BetaContentBlockParam, BetaJSONOutputFormat, BetaMessage, BetaMessageParam, BetaToolUnion } from "@anthropic-ai/sdk/resources/beta/messages";
import { SnowError } from "@snow/shared";
import type { AiProvider, AiRequest, TextRequest } from "@snow/core";
import type { z } from "zod";
import { HeadStart } from "../head-start.ts";
import { explain } from "./problems.ts";

/** More than any reply here needs. It is a ceiling, not a cost. */
const MAX_TOKENS = 64_000;
const MAX_PAUSES = 5;
/** Called directly, so that what it finds comes with citations. */
const webSearch: BetaToolUnion = { type: "web_search_20260318", name: "web_search", max_uses: 5, allowed_callers: ["direct"] };

interface Extras { format?: BetaJSONOutputFormat; web?: boolean; onText?: (chunk: string) => void }

export class ClaudeApi implements AiProvider {
  /** Far below the limits of the smallest account, which are for all requests in a minute: https://platform.claude.com/docs/en/api/rate-limits */
  readonly atOnce = 8;
  private readonly headStart = new HeadStart();
  constructor(private readonly client: Anthropic, private readonly model: string) {}

  async generate<T extends z.ZodType>({ schema, ...request }: AiRequest & { schema: T }): Promise<z.infer<T>> {
    const { type, schema: shape } = betaZodOutputFormat(schema);
    // Very rarely a reply breaks its schema. Asking again nearly always works.
    for (let attempt = 1; attempt <= 2; attempt++) {
      const { stop_reason, content } = await this.send(request, [toTurn(request)], { format: { type, schema: shape } });
      if (stop_reason === "schema_enforcement_failed") continue;
      if (stop_reason !== "end_turn") throw new SnowError("Claude had more to write than fits in one reply. Try again.", "output");
      const reply = schema.safeParse(parseJson(content.findLast((block) => block.type === "text")?.text));
      if (reply.success) return reply.data;
    }
    throw new SnowError("Claude's reply couldn't be used. Try again.", "output");
  }

  async text({ web, images = [], onText, ...request }: TextRequest): Promise<string> {
    const turns = [toTurn(request, images)], written: BetaContentBlock[] = [];
    for (let pauses = 0; ; pauses++) {
      const message = await this.send(request, turns, { ...(web ? { web } : {}), ...(onText ? { onText } : {}) });
      written.push(...message.content);
      if (message.stop_reason !== "pause_turn" || pauses === MAX_PAUSES) return withSources(written);
      // A long search can pause. Sending back what there is so far lets Claude carry on.
      turns.push({ role: "assistant", content: message.content });
    }
  }

  private send(request: AiRequest, messages: BetaMessageParam[], extras: Extras): Promise<BetaMessage> {
    // Everything that comes before the prompt. The material is what makes it long.
    const beginning = request.material ? JSON.stringify([request.system, request.effort, extras.format, extras.web, request.material]) : "";
    return this.headStart.run(beginning, (begun) => this.stream(request, messages, extras, begun));
  }

  private async stream({ system, material = "", prompt, effort = "medium" }: AiRequest, messages: BetaMessageParam[], { format, web, onText }: Extras, begun: () => void): Promise<BetaMessage> {
    try {
      const stream = this.client.beta.messages.stream({
        model: this.model, max_tokens: MAX_TOKENS, system, messages,
        output_config: { effort, ...(format ? { format } : {}) },
        ...(web ? { tools: [webSearch] } : {}),
        // When the model declines, Anthropic's choice of another one answers instead. Ordinary security and theory questions can need it. Haiku has no such choice.
        ...(this.model.startsWith("claude-haiku") ? {} : { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }),
      });
      stream.once("streamEvent", begun);
      if (onText) stream.on("text", (chunk) => onText(chunk));
      const message = await stream.finalMessage();
      if (message.stop_reason === "refusal") throw new SnowError("Claude declined this one. Try asking for it in another way or choose another model on the Your AI page.", "refused");
      return message;
    } catch (error) {
      throw explain(error, system.length + material.length + prompt.length);
    }
  }
}

function toTurn({ material, prompt }: AiRequest, images: NonNullable<TextRequest["images"]> = []): BetaMessageParam {
  const content: BetaContentBlockParam[] = [
    // Marked for reuse, because the next requests send the same material again.
    ...(material ? [{ type: "text" as const, text: material, cache_control: { type: "ephemeral" as const } }] : []),
    ...images.map(({ mediaType, data }) => ({ type: "image" as const, source: { type: "base64" as const, media_type: mediaType, data: Buffer.from(data).toString("base64") } })),
    { type: "text", text: prompt },
  ];
  return { role: "user", content };
}

/** Claude cites pages beside its text, not always in it, so the ones it left out are listed at the end. */
function withSources(content: readonly BetaContentBlock[]): string {
  const blocks = content.filter((block) => block.type === "text");
  const text = blocks.map((block) => block.text).join("");
  const cited = new Map(blocks.flatMap((block) => block.citations ?? []).flatMap((c) => (c.type === "web_search_result_location" && !text.includes(c.url) ? [[c.url, c.title] as const] : [])));
  return cited.size ? `${text}\n\nPages used:\n${[...cited].map(([url, title]) => `- ${title ?? "Page"}: ${url}`).join("\n")}` : text;
}

function parseJson(text = ""): unknown {
  try { return JSON.parse(text); } catch { return undefined; }
}
