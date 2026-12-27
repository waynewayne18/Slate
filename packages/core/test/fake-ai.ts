import type { z } from "zod";
import type { AiProvider, AiRequest, Connections, TextRequest } from "@snow/core";
import { CheckReply } from "../src/customise/check.ts";
import { PlanReply } from "../src/customise/plan.ts";
import { ReviewReply } from "../src/content/review.ts";
import { SuggestionReply } from "../src/feedback/learn.ts";
import { CardsReply, DoubtReply, LessonsReply, NotesReply, OutlineReply, QuestionsReply } from "../src/content/schemas.ts";

const none = { kind: "none" as const, value: "", alt: "" };
const written = (prompt: string) => ({ type: "written" as const, difficulty: "easy" as const, prompt, options: [], answerIndex: -1, markScheme: [{ point: "says why", marks: 2 }], modelAnswer: "Because", figure: none });
const mcq = (prompt: string) => ({ type: "mcq" as const, difficulty: "easy" as const, prompt, options: ["right", "x", "y", "z"], answerIndex: 0, markScheme: [], modelAnswer: "right", figure: none });
const note = { text: "", items: [], sourceTitle: "", sourceUrl: "" };

/** For connections that have nothing to sell. */
export const noCredits: Pick<Connections, "buy" | "creditsCode"> = { buy: async () => ({ url: "https://example.org/pay" }), creditsCode: async () => ({ code: "SNOW-1" }) };

/** Stands in for a real AI. A test can change what it replies, or make it fail on one kind of request. */
export class FakeAi implements AiProvider {
  atOnce?: number;
  calls: (AiRequest & { schema?: unknown })[] = [];
  outlines = [{ categories: [{ name: "Transport layer", concepts: [{ name: "TCP", summary: "s" }, { name: "UDP", summary: "s" }] }] }];
  /** The mark scheme allows 2, so this also checks that a mark is capped. */
  marks: unknown = { points: [{ index: 0, awarded: 99, reason: "ok" }], feedback: "Good." };
  chat = "Hello there";
  doubt: unknown = { unsure: false, question: "", guesses: [] };
  weak: unknown[] = [];
  pattern = { line: "", why: "" };
  problems: unknown[] = [];
  plan: Record<string, unknown> = { rewrite: [], summary: "", line: "" };
  failOn?: unknown;

  asked(schema: unknown) { return this.calls.filter((c) => c.schema === schema); }

  async generate<T extends z.ZodType>(request: AiRequest & { schema: T }): Promise<z.infer<T>> {
    this.calls.push(request);
    const schema: unknown = request.schema;
    if (schema === this.failOn) throw new Error("stopped");
    const concepts = [...request.prompt.matchAll(/^- (.+): s$/gm)].map((m) => m[1]!);
    const reply = schema === DoubtReply ? this.doubt
      : schema === CheckReply ? { problems: this.problems }
      : schema === ReviewReply ? { weak: this.weak }
      : schema === SuggestionReply ? this.pattern
      : schema === PlanReply ? { problems: this.problems, ...this.plan }
      : schema === OutlineReply ? this.outlines.shift()
      : schema === QuestionsReply ? { ideas: concepts.map((c) => ({ concept: c, idea: `why ${c}`, variants: [mcq(`${c} one`), written(`${c} two`), { ...mcq(`${c} broken`), answerIndex: 9 }] })) }
      : schema === CardsReply ? { cards: concepts.map((c) => ({ concept: c, front: `${c}?`, back: "=1+1" })) }
      : schema === LessonsReply ? { lessons: [...request.prompt.matchAll(/<idea number="(\d+)">\n(.+)/g)].map(([, idea, name]) => ({ idea: Number(idea), front: `About ${name}`, back: "All of it" })) }
      : schema === NotesReply ? {
          blocks: [
            { ...note, kind: "paragraph", text: "Body with ∀x" }, { ...note, kind: "code", text: "int main() {\n  return 0;\n}" },
            { ...note, kind: "added", text: "Extra", sourceTitle: "RFC", sourceUrl: "https://example.org/real" }, { ...note, kind: "added", text: "Extra 2", sourceTitle: "Fake", sourceUrl: "https://example.org/invented" },
          ],
          related: [{ text: "Nearby", sourceTitle: "", sourceUrl: "" }],
        } : this.marks;
    return request.schema.parse(reply);
  }
  async text(request: TextRequest): Promise<string> {
    this.calls.push(request);
    if (request.web) return "A fact. RFC https://example.org/real.";
    for (const word of this.chat.match(/\S+\s*/g) ?? []) request.onText?.(word);
    return this.chat;
  }
}
