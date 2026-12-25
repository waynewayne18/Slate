import { expect, it } from "vitest";
import { z } from "zod";
import { ClaudeCodeProvider, type RunCli } from "../src/ai/claude-code-provider.ts";

const reply = (value: object): RunCli => async () => JSON.stringify({ type: "result", is_error: false, ...value });
const ask = (run: RunCli) => new ClaudeCodeProvider("m", run).generate({ system: "s", prompt: "p", schema: z.object({ n: z.number() }) });

it("returns structured output and sends the material on stdin", async () => {
  let seen: { args: string[]; stdin: string } | undefined;
  const run: RunCli = async (args, stdin) => { seen = { args, stdin }; return JSON.stringify({ is_error: false, structured_output: { n: 4 } }); };
  expect(await new ClaudeCodeProvider("m", run).generate({ system: "s", material: "notes", prompt: "p", schema: z.object({ n: z.number() }) })).toEqual({ n: 4 });
  expect(seen!.stdin).toBe("notes\n\np");
  expect(seen!.args[seen!.args.indexOf("--tools") + 1]).toBe("");
});
it("rejects a reply of the wrong shape", () => expect(ask(reply({ structured_output: { n: "4" } }))).rejects.toMatchObject({ kind: "output" }));
it("recognises a missing sign-in", () => expect(ask(reply({ is_error: true, result: "Authentication error" }))).rejects.toMatchObject({ kind: "auth" }));
it("streams text", async () => {
  const chunks: string[] = [];
  const line = JSON.stringify({ type: "stream_event", event: { delta: { type: "text_delta", text: "Hi" } } });
  const run: RunCli = async (_a, _s, _c, onLine) => { onLine!(line); return `${line}\n${JSON.stringify({ is_error: false, result: "Hi" })}`; };
  expect(await new ClaudeCodeProvider("m", run).text({ system: "s", prompt: "p", onText: (c) => chunks.push(c) })).toBe("Hi");
  expect(chunks).toEqual(["Hi"]);
});
