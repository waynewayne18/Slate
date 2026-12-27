import type { AiProvider, AiRequest, TextRequest } from "@snow/core";
import { SnowError } from "@snow/shared";
import { z } from "zod";
import type { CreditsApi } from "./api.ts";

/** Writes and marks with the AI behind Snow Study's credits. The server picks the model. */
export class CreditsAi implements AiProvider {
  /** Below what the server lets one account do. */
  readonly atOnce = 4;
  constructor(private readonly api: CreditsApi, private readonly code: string) {}

  async generate<T extends z.ZodType>({ schema, ...request }: AiRequest & { schema: T }): Promise<z.infer<T>> {
    const { $schema: _version, ...shape } = z.toJSONSchema(schema, { io: "input" });
    const reply = schema.safeParse(parseJson(await this.api.ask(this.code, { ...plain(request), schema: shape })));
    if (!reply.success) throw new SnowError("The AI's reply couldn't be used. Try again.", "output");
    return reply.data;
  }
  text({ web = false, images = [], onText, ...request }: TextRequest): Promise<string> {
    return this.api.ask(this.code, { ...plain(request), web, images: images.map(({ mediaType, data }) => ({ mediaType, data: Buffer.from(data).toString("base64") })) }, onText);
  }
}

/** Only what the server knows. It refuses anything else. */
const plain = ({ system, material = "", prompt, effort = "medium" }: AiRequest) => ({ system, material, prompt, effort });

function parseJson(text: string): unknown {
  try { return JSON.parse(text); } catch { return undefined; }
}
