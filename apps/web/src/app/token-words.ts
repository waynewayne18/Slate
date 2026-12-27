import type { ConnectionInfo } from "@snow/shared";

/** Where the tokens come from that an AI uses. `ai` is the one in use, if that is known yet. */
export const tokensFrom = (ai: ConnectionInfo | undefined) => (ai?.plan ? `count towards the limit of your ${ai.plan.name}` : ai?.setup === "credits" ? "are paid for with your Snow Study credits" : ai?.setup === "key" ? "are charged to your API account" : "count towards your plan's limit or your API bill");

/** Most languages come close to this, with the spaces. */
const LETTERS_PER_WORD = 6;
const number = new Intl.NumberFormat("en-GB");
/** Rounded, because it is only there to give an idea: "about 1,200 words". */
export function aboutWords(characters: number): string {
  const words = Math.max(1, characters / LETTERS_PER_WORD), step = 10 ** Math.max(0, Math.floor(Math.log10(words)) - 1);
  const rounded = Math.max(1, Math.round(words / step) * step);
  return `about ${number.format(rounded)} ${rounded === 1 ? "word" : "words"}`;
}
