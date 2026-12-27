import type { ConnectionInfo, Credits } from "@snow/shared";

/** Where the tokens come from that an AI uses. `ai` is the one in use, if that is known yet. */
export const tokensFrom = (ai: ConnectionInfo | undefined) => (ai?.plan ? `count towards the limit of your ${ai.plan.name}` : ai?.setup === "credits" ? "are paid for with your Snow Study credits" : ai?.setup === "key" ? "are charged to your API account" : "count towards your plan's limit or your API bill");

/** Most languages come close to this, with the spaces. */
const LETTERS_PER_WORD = 6;
const number = new Intl.NumberFormat("en-GB");
/** Rounded, because it is only there to give an idea: "about 1,200 words". */
export const aboutWords = (characters: number) => about(characters / LETTERS_PER_WORD, "word");
/** The same for what it takes to prepare that much: "about 160 credits". */
export const aboutCredits = (characters: number, { perThousandWords }: Credits) => about((characters / LETTERS_PER_WORD / 1000) * perThousandWords, "credit");

function about(exactly: number, what: string): string {
  const amount = Math.max(1, exactly), step = 10 ** Math.max(0, Math.floor(Math.log10(amount)) - 1), rounded = Math.max(1, Math.round(amount / step) * step);
  return `about ${number.format(rounded)} ${what}${rounded === 1 ? "" : "s"}`;
}
