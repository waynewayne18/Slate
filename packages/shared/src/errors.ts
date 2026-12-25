import { z } from "zod";

export const ErrorKind = z.enum([
  /** It doesn't exist. */ "missing",
  /** The request makes no sense as sent. */ "invalid",
  /** It can't be done in the current state. */ "conflict",
  /** An AI isn't connected, or its sign-in or key was refused. */ "auth",
  /** A plan or rate limit was reached. */ "limit",
  /** The AI declined. */ "refused",
  /** The AI's reply couldn't be used. */ "output",
  /** Something outside can't be reached. */ "unavailable",
]);
export type ErrorKind = z.infer<typeof ErrorKind>;

/** Every failure the student should read about. Its message is shown as it is. Anything else thrown is a bug. */
export class SlateError extends Error {
  constructor(message: string, readonly kind: ErrorKind) { super(message); }
}
