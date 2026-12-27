import { SnowError } from "@snow/shared";
import { z } from "zod";

/**
 * Gets a reply that matches `schema` from an AI that only promises text.
 * It asks in words, checks the reply, and gives one more chance with the reason the first one failed.
 */
export async function askForJson<T extends z.ZodType>(schema: T, prompt: string, ask: (prompt: string) => Promise<string>): Promise<z.infer<T>> {
  const shape = z.toJSONSchema(schema);
  const request = `${prompt}\n\nReply with JSON and nothing else: no introduction and no code fence. It must follow this JSON Schema:\n${JSON.stringify(shape)}`;
  // Models often add a fence or a few words, so only the part between the outer brackets counts.
  const [open, close] = shape.type === "array" ? ["[", "]"] as const : ["{", "}"] as const;
  const read = (reply: string) => {
    try {
      const parsed = schema.safeParse(JSON.parse(reply.slice(reply.indexOf(open), reply.lastIndexOf(close) + 1)));
      return parsed.success ? { value: parsed.data } : { problem: z.prettifyError(parsed.error) };
    } catch (error) { return { problem: (error as Error).message }; }
  };

  const reply = await ask(request);
  const first = read(reply);
  if (first.problem === undefined) return first.value;
  const second = read(await ask(`${request}\n\nYour last reply couldn't be used.\n<last_reply>\n${reply}\n</last_reply>\n<problem>\n${first.problem}\n</problem>\nSend the whole reply again with that put right.`));
  if (second.problem !== undefined) throw new SnowError("Your AI's reply couldn't be read, twice in a row. Try again or choose another model on the Your AI page.", "output");
  return second.value;
}
