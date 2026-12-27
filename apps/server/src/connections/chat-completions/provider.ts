import type { AiProvider, AiRequest, TextRequest } from "@snow/core";
import { SnowError } from "@snow/shared";
import { z } from "zod";
import { readEventStream } from "../event-stream.ts";
import { askForJson } from "../json-reply.ts";
import { ApiError, toError, type ChatApi } from "./api.ts";

/** Writes and marks with a model of one of the companies in `companies.ts`. */
export class ChatCompletions implements AiProvider {
  constructor(private readonly api: ChatApi, private readonly model: string) {}

  generate<T extends z.ZodType>({ schema, ...request }: AiRequest & { schema: T }): Promise<z.infer<T>> {
    return askForJson(schema, request.prompt, (prompt) => this.text({ ...request, prompt }));
  }

  async text({ system, material, prompt, effort = "medium", web, images = [], onText }: TextRequest): Promise<string> {
    const { name, thinking } = this.api.company;
    if (web) throw new SnowError(`Snow Study can't search the web with ${name}. Choose another AI on the Your AI page for that.`, "unavailable");
    // The material comes first, because most companies charge less for a start they have read before.
    const text = material ? `${material}\n\n${prompt}` : prompt;
    const body = {
      model: this.model, stream: true, messages: [
        { role: "system", content: system },
        { role: "user", content: images.length ? [...images.map((i) => ({ type: "image_url", image_url: { url: `data:${i.mediaType};base64,${Buffer.from(i.data).toString("base64")}` } })), { type: "text", text }] : text },
      ],
    };
    const response = await this.api.call("/chat/completions", { ...body, ...thinking(effort) }).catch((error: unknown) => {
      // Some models don't let the effort be chosen. The answer matters more than the setting.
      if (error instanceof ApiError && error.aboutThinking) return this.api.call("/chat/completions", body);
      throw error;
    });
    return this.read(response, onText);
  }

  /** The text of a streamed reply. Only a reason for its end means that all of it arrived. */
  private async read(response: Response, onText?: (chunk: string) => void): Promise<string> {
    const { name } = this.api.company;
    let text = "", end = "";
    for await (const data of readEventStream(response, this.api.lost)) {
      if (data === "[DONE]") break;
      const event = Event.safeParse(JSON.parse(data)).data;
      if (event?.error) throw toError(this.api.company, event);
      const [choice] = event?.choices ?? [], piece = choice?.delta?.content;
      if (piece) { text += piece; onText?.(piece); }
      end = choice?.finish_reason ?? end;
    }
    if (end === "stop") return text;
    if (!end) throw this.api.lost();
    // Google adds its reason after this word.
    if (end.startsWith("content_filter")) throw new SnowError(`${name} declined to answer this.`, "refused");
    if (end === "length") throw new SnowError(`${name} stopped before the end of its reply. Try again or choose another model on the Your AI page.`, "output");
    throw toError(this.api.company, undefined);
  }
}

const Event = z.object({
  error: z.unknown().optional(),
  choices: z.array(z.object({ delta: z.object({ content: z.string().nullish() }).nullish(), finish_reason: z.string().nullish() })).optional(),
});
