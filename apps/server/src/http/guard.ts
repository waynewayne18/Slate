import type { FastifyInstance } from "fastify";
import { Refusal } from "./problems.ts";

/** The header that brings the key. */
export const KEY = "x-snow-key";

const headers = {
  // The pictures are found on Wikimedia Commons. Nothing else comes from outside, and nothing is sent there.
  "content-security-policy": "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob: https://upload.wikimedia.org; font-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  "cross-origin-opener-policy": "same-origin", "cross-origin-resource-policy": "same-origin",
  "referrer-policy": "no-referrer", "x-content-type-options": "nosniff", "x-frame-options": "DENY",
};

/**
 * Lets only pages served from this computer use Snow Study, so that no other website can read notes or spend an AI plan.
 * - Host: another site can point its own name at this computer, and its pages then count as ours to a browser.
 * - Origin: a browser says which page sent a request.
 * - Content type: a browser asks first before it sends these types to another site, and Snow Study never agrees.
 * - Key: another person who is logged in to this computer can reach the address too, but doesn't know the key of the app's own window.
 */
export function guard(app: FastifyInstance, key?: string): void {
  app.addHook("onRequest", async (request, reply) => {
    reply.headers(headers);
    const { host = "", origin, "content-type": type = "" } = request.headers;
    if (!isHere(`http://${host}`) || (origin !== undefined && !isHere(origin))) throw new Refusal(403, "Snow Study only answers pages on this computer.");
    if (key !== undefined && request.headers[KEY] !== key) throw new Refusal(403, "Snow Study only answers its own window.");
    if (!["GET", "HEAD"].includes(request.method) && !/^application\/(json|octet-stream)\b/.test(type)) throw new Refusal(415, "Snow Study only takes JSON and files.");
  });
}

function isHere(address: string): boolean {
  try { return ["localhost", "127.0.0.1"].includes(new URL(address).hostname); } catch { return false; }
}
