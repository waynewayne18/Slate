import { randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { ErrorKind, SnowError } from "@snow/shared";
import { z } from "zod";
import { readEventStream } from "../event-stream.ts";

const Shop = z.object({ live: z.boolean(), perThousandWords: z.number(), products: z.array(z.object({ id: z.string(), name: z.string(), pence: z.number().int(), credits: z.number(), extra: z.string() })) });
const Account = z.object({ credits: z.number() });
const Page = z.object({ url: z.url({ protocol: /^https$/ }) });
/** The server writes these for the student, in the same way as Snow Study's own errors. */
const Problem = z.object({ kind: ErrorKind, message: z.string() });
const Event = z.discriminatedUnion("type", [
  z.object({ type: z.literal("text"), text: z.string() }), z.object({ type: z.literal("end"), text: z.string() }), Problem.extend({ type: z.literal("problem") }),
]);
export type Shop = z.infer<typeof Shop>;

export interface CreditsApiOptions {
  server: string;
  /** How long to wait before asking again after the connection broke off. */
  retryMs: readonly number[];
  fetch: typeof fetch;
}

const lost = () => new SnowError("Snow Study credits can't be reached. Check your internet connection, then try again.", "unavailable");

/** Talks to the server that keeps the credits. */
export class CreditsApi {
  constructor(private readonly options: CreditsApiOptions) {}

  /** What this student can buy. The large packs are for people who have bought one before. */
  shop = (code?: string): Promise<Shop> => this.read(Shop, "/v1/shop", code);
  account = (code: string) => this.read(Account, "/v1/account", code);
  checkout = (code: string, product: string) => this.read(Page, "/v1/checkout", code, { product });

  /** Gives the whole reply, and its pieces to `onText` as they come. */
  async ask(code: string, request: object, onText: (piece: string) => void = () => {}): Promise<string> {
    // With the same id, the server gives the same reply again and takes its price once.
    const id = randomUUID(), waits = [...this.options.retryMs];
    for (let said = 0; ;) {
      try {
        const response = await this.send("/v1/ai", code, request, id);
        let at = 0;
        for await (const data of readEventStream(response, lost)) {
          const event = Event.parse(JSON.parse(data));
          if (event.type === "problem") throw new Refusal(event.message, event.kind);
          if (event.type === "end") return event.text;
          // After a new start it begins from the top, and what was shown already isn't shown twice.
          const fresh = event.text.slice(Math.max(0, said - at));
          at += event.text.length;
          if (at > said) { said = at; onText(fresh); }
        }
        throw lost();
      } catch (error) {
        const wait = waits.shift();
        if (error instanceof Refusal || wait === undefined) throw error;
        await sleep(wait);
      }
    }
  }

  private async read<T extends z.ZodType>(shape: T, path: string, code?: string, body?: object): Promise<z.infer<T>> {
    const reply = shape.safeParse(await (await this.send(path, code, body)).json().catch(() => undefined));
    if (!reply.success) throw lost();
    return reply.data;
  }
  private async send(path: string, code?: string, body?: object, id?: string): Promise<Response> {
    const response = await this.options.fetch(this.options.server + path, {
      redirect: "error", headers: { ...(code ? { authorization: `Bearer ${code}` } : {}), ...(id ? { "snow-request": id } : {}), ...(body ? { "content-type": "application/json" } : {}) },
      ...(body ? { method: "POST", body: JSON.stringify(body) } : {}),
    }).catch(() => { throw lost(); });
    if (response.ok) return response;
    const problem = Problem.safeParse(await response.json().catch(() => undefined)).data;
    throw problem ? new Refusal(problem.message, problem.kind) : lost();
  }
}
/** What the server said itself. Asking again wouldn't change it. */
class Refusal extends SnowError {}
