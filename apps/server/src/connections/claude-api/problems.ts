import Anthropic from "@anthropic-ai/sdk";
import { SnowError, type ErrorKind } from "@snow/shared";

const tooMuch = "This topic has more material than Claude can read at once. Move some of it into another topic.";
/** By the API's own error types, because an error in the middle of a reply has no HTTP status. */
const problems: Record<string, [message: string, kind: ErrorKind]> = {
  authentication_error: ["Claude didn't accept your API key. Copy it again from platform.claude.com, then paste it on the Your AI page.", "auth"],
  permission_error: ["Your API key isn't allowed to do this. Choose another model on the Your AI page or use another key.", "auth"],
  not_found_error: ["Your API key can't use this model. Choose another model on the Your AI page.", "auth"],
  billing_error: ["Your Claude account has run out of credit. Add some at platform.claude.com, then try again.", "limit"],
  rate_limit_error: ["You've reached your Claude account's limit for now. Wait a few minutes, then try again.", "limit"],
  request_too_large: [tooMuch, "invalid"],
  overloaded_error: ["Claude is busy at the moment. Wait a few minutes, then try again.", "unavailable"],
  api_error: ["Claude has a problem of its own at the moment. Wait a few minutes, then try again.", "unavailable"],
  timeout_error: ["Claude took too long to answer. Try again.", "unavailable"],
};
/** Far above any normal request, so a request this long that is turned down was turned down for its length. */
const HUGE = 1_000_000;

/** Turns what went wrong into something the student can act on. Anything it doesn't know is a bug, and comes back as it is. */
export function explain(error: unknown, characters = 0): unknown {
  if (error instanceof Anthropic.APIConnectionError) return new SnowError("Claude can't be reached. Check your internet connection, then try again.", "unavailable");
  if (error instanceof Anthropic.APIError) {
    if (error.errorCode === "enforced_spend_limit_reached") return new SnowError("Your Claude account has reached its monthly spending limit. Raise it at platform.claude.com, then try again.", "limit");
    const known = problems[error.type ?? "api_error"];
    if (known) return new SnowError(...known);
    if (characters > HUGE) return new SnowError(tooMuch, "invalid");
    return new SnowError(`Claude didn't accept this request. It said: ${error.apiMessage ?? "nothing more"}`, "invalid");
  }
  if (error instanceof Anthropic.AnthropicError) return new SnowError("The connection to Claude broke off. Try again.", "unavailable");
  return error;
}
