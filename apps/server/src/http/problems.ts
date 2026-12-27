import { maxUploadBytes, SnowError, type ErrorKind } from "@snow/shared";

const statusOf: Record<ErrorKind, number> = { invalid: 400, auth: 401, missing: 404, conflict: 409, refused: 422, limit: 429, output: 502, unavailable: 503 };

/** A request that Snow Study's own screens never send. */
export class Refusal extends Error {
  constructor(readonly statusCode: number, message: string) { super(message); }
}

/** What the screens are told. Without a `kind` it was a bug, which is noted here and never described to the student. */
export function toProblem(error: unknown): { status: number; body: { message: string; kind?: ErrorKind } } {
  if (error instanceof SnowError) return { status: statusOf[error.kind], body: { message: error.message, kind: error.kind } };
  const status = (error as { statusCode?: number }).statusCode ?? 500;
  if (status === 413) return { status, body: { message: `That's too big. Snow Study takes up to ${maxUploadBytes / 1024 ** 2} MB at a time.`, kind: "invalid" } };
  if (error instanceof Refusal || status < 500) return { status, body: { message: error instanceof Refusal ? error.message : "Snow Study didn't understand that. Reload the page, then try again.", kind: "invalid" } };
  // A page that is closed before its reply comes is nobody's mistake.
  if ((error as NodeJS.ErrnoException).code !== "ERR_STREAM_PREMATURE_CLOSE") noteBug(error);
  return { status: 500, body: { message: "Something went wrong." } };
}

/** Says in the terminal where a bug is. An error about broken JSON quotes the text it was reading, which can be study material, so that part is left out. */
export function noteBug(error: unknown): void {
  const stack = error instanceof Error ? error.stack ?? "" : "Something that isn't an error was thrown.";
  console.error(error instanceof SyntaxError ? `${error.name}\n${stack.slice(stack.indexOf("\n    at ") + 1)}` : stack);
}
