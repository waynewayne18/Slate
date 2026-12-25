import type { z } from "zod";
import type { AiProvider, AiRequest, TextRequest } from "@slate/core";
import { SlateError } from "@slate/shared";

const COMMON = new Set("that this with from they them their there then than when which what have been will would each only also into because gives given says states".split(" "));
const words = (text: string) => [...text.toLowerCase().matchAll(/[\p{L}\p{N}]{4,}/gu)].map((m) => m[0].slice(0, 6)).filter((w) => !COMMON.has(w));

/** No AI runs in the preview. Answers are marked by looking for the mark scheme's own words, and chat replies are fixed. */
export class PreviewAi implements AiProvider {
  async generate<T extends z.ZodType>(request: AiRequest & { schema: T }): Promise<z.infer<T>> {
    let sent: { markScheme?: { index: number; point: string; marks: number }[]; studentAnswer?: string } = {};
    try { sent = JSON.parse(request.prompt); } catch { /* not a marking request */ }
    if (!sent.markScheme) throw new SlateError("The preview can't write new questions. The app does this with your AI.", "unavailable");
    const said = new Set(words(sent.studentAnswer ?? ""));
    const points = sent.markScheme.map(({ index, point, marks }) => {
      const wanted = [...new Set(words(point))], found = wanted.filter((w) => said.has(w)).length;
      const awarded = found >= Math.max(1, wanted.length * 0.4) ? marks : 0;
      return { index, awarded, reason: awarded ? "Your answer covers this." : "Not found in your answer." };
    });
    const got = points.reduce((n, p) => n + p.awarded, 0), max = sent.markScheme.reduce((n, p) => n + p.marks, 0);
    return request.schema.parse({ points, feedback: got === max ? "Every point is there." : got ? "A good start. Look at the points you missed." : "Compare your answer with the model answer below." });
  }
  async text(request: TextRequest): Promise<string> {
    const reply = "This is the preview, so this reply is fixed. In the app, your own AI explains things here using your material.";
    for (const word of reply.match(/\S+\s*/g)!) { request.onText?.(word); await new Promise((done) => setTimeout(done, 25)); }
    return reply;
  }
}
