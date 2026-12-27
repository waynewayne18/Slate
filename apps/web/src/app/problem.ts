import { SnowError, type ErrorKind } from "@snow/shared";

export interface Problem { message: string; kind?: ErrorKind }
/** Only a `SnowError` is written for the student. Anything else is a bug, and its message would mean nothing to them. */
export const problemOf = (error: unknown): Problem => (error instanceof SnowError ? { message: error.message, kind: error.kind } : { message: "Something went wrong in Snow Study. Try again." });
