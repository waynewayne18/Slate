import { SlateError, type ErrorKind } from "@slate/shared";

export interface Problem { message: string; kind?: ErrorKind }
/** Only a `SlateError` is written for the student. Anything else is a bug, and its message would mean nothing to them. */
export const problemOf = (error: unknown): Problem => (error instanceof SlateError ? { message: error.message, kind: error.kind } : { message: "Something went wrong in Slate. Try again." });
