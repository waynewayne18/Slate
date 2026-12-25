/** Names are compared this way: "TCP" and "tcp " are the same, but "C", "C++" and "C#" are not. */
export const nameKey = (name: string) => name.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();

/** Windows refuses these as file names, whatever follows the dot. */
const RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)$/;
const MAX_LENGTH = 48;

/** A readable id in any alphabet that is safe as a file name. Names that reduce to the same letters get a number. */
export function uniqueId(name: string, taken: ReadonlySet<string>): string {
  const letters = name.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, "-").replace(/^-/, "");
  const base = [...letters].slice(0, MAX_LENGTH).join("").replace(/-$/, "") || "item";
  let id = base;
  for (let n = 2; taken.has(id) || RESERVED.test(id); n++) id = `${base}-${n}`;
  return id;
}
