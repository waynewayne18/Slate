import type { CopilotClient, CopilotSession, CreateSessionOptions, ErrorData } from "@microsoft/copilot-sdk";
import type { AiProvider, AiRequest, TextRequest } from "@snow/core";
import { SnowError } from "@snow/shared";
import type { z } from "zod";
import { askForJson } from "../json-reply.ts";

/** A model as GitHub describes it for this student's plan. */
export type CopilotModel = Awaited<ReturnType<CopilotClient["rpc"]["models"]["list"]>>["models"][number];
/** Has one conversation with Copilot. */
export type Converse = <T>(options: CreateSessionOptions, talk: (session: CopilotSession) => Promise<T>) => Promise<T>;

/** There is no sign-in, or GitHub no longer accepts it. */
export class SignedOut extends SnowError {
  constructor() { super("You're signed out of GitHub Copilot. Sign in again on the Your AI page.", "auth"); }
}

/** Notes for a whole topic can take minutes. */
const LONGEST_MS = 15 * 60_000;

/** Writes and marks with a model on the student's Copilot plan. */
export class CopilotProvider implements AiProvider {
  constructor(private readonly converse: Converse, private readonly model: CopilotModel) {}

  generate<T extends z.ZodType>({ schema, ...request }: AiRequest & { schema: T }): Promise<z.infer<T>> {
    return askForJson(schema, request.prompt, (prompt) => this.text({ ...request, prompt }));
  }

  async text({ system, material, prompt, effort, web, images = [], onText }: TextRequest): Promise<string> {
    if (web) throw new SnowError("Snow Study can't search the web with GitHub Copilot. Choose another AI on the Your AI page for that.", "unavailable");
    // The runtime would leave the pictures out without a word. GitHub doesn't say what "Auto" can see, but it only picks models that suit the request.
    if (images.length && !(this.model.capabilities.supports?.vision ?? this.model.id === "auto")) throw new SnowError("This model can't look at pictures. Choose another one on the Your AI page.", "refused");
    return this.converse({
      model: this.model.id, clientName: "Snow Study",
      // The material comes first, because a start that Copilot has read before costs the student less. The rules after it say to treat it as data.
      systemMessage: { mode: "replace", content: material ? `${material}\n\n${system}` : system },
      ...(effort && this.model.supportedReasoningEfforts?.includes(effort) ? { inference: { reasoningEffort: effort } } : {}),
      tools: { availableTools: [] },
      events: { streaming: true },
      github: { telemetryEnabled: false },
      state: { infiniteSessions: { enabled: false } },
      // Otherwise the runtime puts the time and other remarks around what Snow Study asks.
      hooks: { handlers: { onUserPromptTransformed: ({ prompt }) => ({ modifiedTransformedPrompt: prompt }) } },
    }, async (session) => {
      const reply = listen(session, onText);
      const attachments = images.map((i) => ({ type: "blob" as const, data: Buffer.from(i.data).toString("base64"), mimeType: i.mediaType }));
      await session.sendAndWait({ prompt, attachments }, LONGEST_MS).catch(() => { throw reply.tooLong ? tooMuch() : toError(reply.problem); });
      if (reply.declined) throw declined();
      if (reply.cutOff) throw new SnowError("Copilot stopped before the end of its reply. Try again or choose another model on the Your AI page.", "output");
      return reply.text;
    });
  }
}

interface Reply { text: string; cutOff: boolean; declined: boolean; tooLong: boolean; problem?: ErrorData }

/** Collects a reply as it arrives. One that reaches the model's limit is carried on in further messages, which belong together. */
function listen(session: CopilotSession, onText?: (chunk: string) => void): Reply {
  const reply: Reply = { text: "", cutOff: false, declined: false, tooLong: false };
  session.on("assistant.message", ({ data }) => { reply.text += data.content; });
  if (onText) session.on("assistant.message_delta", ({ data }) => onText(data.deltaContent));
  session.on("assistant.usage", ({ data }) => { reply.cutOff = data.finishReason === "length"; reply.declined ||= data.contentFilterTriggered === true; });
  session.on("session.usage_info", ({ data }) => { reply.tooLong = data.currentTokens > data.tokenLimit; });
  session.on("session.error", ({ data }) => { reply.problem = data; });
  return reply;
}

export const unanswered = () => new SnowError("GitHub Copilot isn't answering. Check your internet connection, then try again in a few minutes.", "unavailable");
const declined = () => new SnowError("Copilot declined to answer this.", "refused");
const tooMuch = () => new SnowError("There is too much material for this model to read at once. Choose another model on the Your AI page or split the topic in two.", "invalid");

/** Puts what went wrong in words for the student. The runtime's own message is left out, because it quotes what the server said. */
function toError({ errorType, errorCode, statusCode }: Partial<ErrorData> = {}): SnowError {
  if (statusCode === 401 || errorType === "authentication") return new SignedOut();
  if (errorCode === "static_context_blocked") return tooMuch();
  switch (errorType) {
    case "authorization": return new SnowError("GitHub doesn't let this account use Copilot here. Check your plan at github.com/settings/copilot or choose another AI on the Your AI page.", "auth");
    case "quota": case "session_limits": return new SnowError("Your Copilot plan's allowance is used up. See when it renews at github.com/settings/copilot or choose another AI on the Your AI page.", "limit");
    case "rate_limit": return new SnowError("GitHub Copilot is getting too many requests at once. Wait a minute, then try again.", "limit");
    case "policy": return declined();
    case "context_limit": return tooMuch();
    default: return unanswered();
  }
}
