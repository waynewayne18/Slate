import type { ReactNode } from "react";

/** A link to another site, in a new tab. Addresses come from files and AI replies, so anything that isn't a web address is left as plain text. */
export function OutsideLink({ href, children }: { href: string | undefined; children: ReactNode }) {
  return href && /^https?:\/\//i.test(href) ? <a href={href} target="_blank" rel="noreferrer">{children}<span className="sr"> (opens in a new tab)</span></a> : <>{children}</>;
}
