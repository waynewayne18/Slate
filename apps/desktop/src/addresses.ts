import { CONTACT } from "@snow/shared";

const THIS_COMPUTER = new Set(["127.0.0.1", "localhost", "[::1]"]);

/** The only page the window may show is Snow Study's own. Another path on the same server would leave the person on a bare reply. */
export function isHome(home: string, address: string): boolean {
  if (!URL.canParse(address)) return false;
  const url = new URL(address);
  return url.origin === new URL(home).origin && url.pathname === "/";
}

/** The address to open in the person's browser, or undefined if it isn't another site's page or an email to us. Links come from AI replies and study material. */
export function webPage(address: string): string | undefined {
  if (!URL.canParse(address)) return undefined;
  const url = new URL(address);
  if (url.protocol === "mailto:") return url.pathname === CONTACT ? url.href : undefined;
  if (url.protocol === "http:") url.protocol = "https:";
  return url.protocol === "https:" && !THIS_COMPUTER.has(url.hostname) ? url.href : undefined;
}
