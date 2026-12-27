import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { SnowError } from "@snow/shared";
import { z } from "zod";
import { environment } from "./program.ts";

/** It keeps trying by itself for a long time when Claude can't be reached. */
const LONGEST = 20 * 60_000;

const Result = z.object({
  type: z.literal("result"), is_error: z.boolean(), result: z.string().default(""), errors: z.array(z.string()).default([]),
  structured_output: z.unknown().optional(), stop_reason: z.string().nullish(), api_error: z.string().nullish(), api_error_status: z.number().nullish(),
});
export type Result = z.infer<typeof Result>;
const TextPiece = z.object({ type: z.literal("stream_event"), event: z.object({ delta: z.object({ type: z.literal("text_delta"), text: z.string() }) }) });
const Begun = z.object({ type: z.literal("stream_event") });

export interface Run {
  program: string;
  args: string[];
  system: string;
  /** Claude's own message blocks: text and pictures. */
  content: object[];
  stop: AbortSignal;
  onText?: (chunk: string) => void;
  /** Called when the reply starts. */
  onBegun?: () => void;
}

/**
 * Remembering for five minutes costs less than for the hour that a plan gets otherwise, and is enough for requests that follow each other.
 * Without the second one, Claude Code has a small model read each request to think of a title for it.
 * https://code.claude.com/docs/en/prompt-caching and https://code.claude.com/docs/en/env-vars
 */
const THRIFTY = { FORCE_PROMPT_CACHING_5M: "1", CLAUDE_CODE_DISABLE_TERMINAL_TITLE: "1" };

/** Asks Claude Code one thing. It gets an empty folder to work in, and the study material goes in through its standard input. */
export async function runClaude({ program, args, system, content, stop, onText, onBegun }: Run): Promise<Result> {
  const cwd = await mkdtemp(join(tmpdir(), "snow-"));
  try {
    // In a file, because every program on the computer can read another one's arguments.
    await writeFile(join(cwd, "system.txt"), system);
    const child = spawn(program, [...always, "--system-prompt-file", "system.txt", ...args], {
      cwd, env: { ...environment(), ...THRIFTY }, signal: stop, timeout: LONGEST, killSignal: "SIGKILL", windowsHide: true, stdio: ["pipe", "pipe", "pipe"],
    });
    let result: Result | undefined, complaint = "";
    const read = async () => {
      for await (const line of createInterface({ input: child.stdout })) {
        const message = parseJson(line), piece = TextPiece.safeParse(message);
        if (Begun.safeParse(message).success) onBegun?.();
        if (piece.success) onText?.(piece.data.event.delta.text);
        else result = Result.safeParse(message).data ?? result;
      }
    };
    child.stderr.setEncoding("utf8").on("data", (text: string) => { complaint = (complaint + text).slice(0, 300); });
    child.stdin.on("error", () => { /* It stopped before it had read everything. What it printed says why. */ });
    child.stdin.end(`${JSON.stringify({ type: "user", message: { role: "user", content }, parent_tool_use_id: null })}\n`);
    const [[, killed]] = await Promise.all([once(child, "close"), read()]);
    if (killed) throw new SnowError("Claude Code took too long and was stopped. Try again.", "unavailable");
    if (!result) throw new SnowError(`Claude Code stopped before it answered. Run "claude update" in a terminal, then try again.${complaint.trim() && ` It said: ${complaint.trim()}`}`, "unavailable");
    return result;
  } catch (error) {
    throw stop.aborted ? new SnowError("Snow Study closed before this finished.", "unavailable") : error;
  } finally {
    await rm(cwd, { recursive: true, force: true, maxRetries: 3 });
  }
}

/** None of the person's own settings, rules, plugins or history take part, so everyone's Claude Code answers alike. */
const always = [
  "-p", "--input-format", "stream-json", "--output-format", "stream-json", "--verbose", "--include-partial-messages",
  "--setting-sources", "", "--strict-mcp-config", "--disable-slash-commands", "--no-session-persistence",
];

function parseJson(text: string): unknown {
  try { return JSON.parse(text); } catch { return undefined; }
}
