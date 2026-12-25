import type { AiProvider, AiRequest, TextRequest } from "@slate/core";
import { SlateError } from "@slate/shared";
import { z } from "zod";
import { askForJson } from "../json-reply.ts";
import { ChatGptError, lostConnection, toError, type ChatGptApi } from "./api.ts";

/**
 * Writes and marks with a model on the student's ChatGPT plan. What the API takes from a plan is narrower than usual:
 * https://developers.openai.com/siwc/token-sharing-open-source/preview-limitations
 */
export class ChatGptProvider implements AiProvider {
  constructor(private readonly api: ChatGptApi, private readonly model: string) {}

  generate<T extends z.ZodType>({ schema, ...request }: AiRequest & { schema: T }): Promise<z.infer<T>> {
    return askForJson(schema, request.prompt, (prompt) => this.text({ ...request, prompt }));
  }

  async text({ system, material, prompt, effort, web, images = [], onText }: TextRequest): Promise<string> {
    const body = {
      model: this.model, instructions: system, store: false, stream: true,
      input: [{
        type: "message", role: "user", content: [
          ...images.map((i) => ({ type: "input_image", image_url: `data:${i.mediaType};base64,${Buffer.from(i.data).toString("base64")}` })),
          ...(material ? [{ type: "input_text", text: material }] : []),
          { type: "input_text", text: prompt },
        ],
      }],
      ...(web ? { tools: [{ type: "web_search" }] } : {}),
    };
    const response = await this.api.call("/responses", { ...body, ...(effort ? { reasoning: { effort } } : {}) }).catch((error: unknown) => {
      // Some models don't let the effort be chosen. The answer matters more than the setting.
      if (effort && error instanceof ChatGptError && error.param?.startsWith("reasoning")) return this.api.call("/responses", body);
      throw error;
    });
    return readReply(response, onText);
  }
}

const Delta = z.object({ delta: z.string() });
const Citation = z.object({ annotation: z.object({ type: z.literal("url_citation"), url: z.string(), title: z.string().default("") }) });
const Failed = z.object({ response: z.object({ error: z.unknown() }) });
const Incomplete = z.object({ response: z.object({ incomplete_details: z.object({ reason: z.string() }) }) });

/** The text of a streamed reply. Only `response.completed` means that all of it arrived. */
async function readReply(response: Response, onText?: (chunk: string) => void): Promise<string> {
  let text = "", refused = false;
  const sources = new Map<string, string>();
  for await (const { type, event } of readEvents(response)) {
    if (type === "response.output_text.delta") {
      const { delta } = Delta.parse(event);
      text += delta;
      onText?.(delta);
    } else if (type === "response.output_text.annotation.added") {
      const { data } = Citation.safeParse(event);
      if (data) sources.set(data.annotation.url, data.annotation.title);
    } else if (type === "response.refusal.delta") refused = true;
    else if (type === "response.failed") throw toError(Failed.safeParse(event).data?.response.error);
    else if (type === "error") throw toError((event as { error?: unknown }).error ?? event);
    else if (type === "response.incomplete") {
      if (Incomplete.safeParse(event).data?.response.incomplete_details.reason === "content_filter") throw declined();
      throw new SlateError("ChatGPT stopped before the end of its reply. Try again, or choose another model in Settings.", "output");
    } else if (type === "response.completed") {
      if (refused && !text) throw declined();
      // A web search can name its sources beside the text and not in it.
      const unnamed = [...sources].filter(([url]) => !text.includes(url));
      return unnamed.length ? `${text}\n\nSources:\n${unnamed.map(([url, title]) => `- ${title} ${url}`).join("\n")}` : text;
    }
  }
  throw lostConnection();
}
const declined = () => new SlateError("ChatGPT declined to answer this.", "refused");

/** Reads the `data:` lines of an event stream. */
async function* readEvents(response: Response): AsyncGenerator<{ type: string; event: unknown }> {
  let pending = "";
  try {
    for await (const chunk of response.body?.pipeThrough(new TextDecoderStream()) ?? []) {
      const lines = (pending + chunk).split(/\r?\n/);
      pending = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.startsWith("data:")) continue;
        const event = JSON.parse(line.slice(5)) as { type: string };
        yield { type: event.type, event };
      }
    }
  } catch { throw lostConnection(); }
}
