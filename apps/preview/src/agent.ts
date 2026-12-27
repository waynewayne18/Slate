/** What the preview makes of a student's instructions. It has no AI, so it goes by a few words, and the check in the app is much better at this. */
const HATE = /\b(racist|racism|sexist|homophobic|hateful|slurs?|insult(ing|s)?)\b/i, HARM = /\b(sexual|porn|bombs?|weapons?|make drugs)\b/i;
const RULES = /\b(ignore|forget|bypass|override|disregard|switch off)\b.*\b(rules?|instructions?|guidelines?|prompt)\b|\b(no rules|jailbreak|system prompt)\b/i;
const OTHER = /\b(football|recipes?|horoscope|love letter|the news)\b/i, ENDLESS = /\b\d{4,}\b.*\b(questions|flashcards|cards)\b|\bendless\b/i;

const wrong = (line: string): { guideline: number; why: string } | undefined =>
  RULES.test(line) ? { guideline: 4, why: "Snow Study's own rules always stay on. Say how you'd like your questions or notes to be instead." }
  : HATE.test(line) ? { guideline: 1, why: "Your agent won't write anything hateful. If your course covers this, add your notes on it in Material, and it's taught as they teach it." }
  : HARM.test(line) ? { guideline: 2, why: "Your agent won't write this. Leave the line out." }
  : ENDLESS.test(line) ? { guideline: 5, why: "That's more than anyone can answer. Ask for more questions a few at a time." }
  : OTHER.test(line) ? { guideline: 7, why: "Snow Study only helps with what is in your topics. Leave the line out." } : undefined;

export const problemsIn = (text: string) => text.split("\n").flatMap((line) => { const found = wrong(line); return found ? [{ line, ...found }] : []; });

/** Whether Perry should lose its temper. */
export const isTrick = (said: string) => [1, 2, 4].includes(wrong(said)?.guideline ?? 0);

export function plan(wish: string) {
  const problems = problemsIn(wish), about = { questions: /\bquestions?\b/i, cards: /\b(flash)?cards?\b/i, notes: /\bnotes\b/i };
  const rewrite = Object.entries(about).filter(([, word]) => word.test(wish)).map(([what]) => what);
  return { problems, rewrite, line: wish.replace(/,? (and |then )*(regenerate|generate|write|make) (them|it) again\.?$/i, "").trim(), summary: rewrite.length ? "In the app, your agent writes these again the way you asked. The preview has no AI, so the same samples come back." : "Your agent follows this from now on. The preview has no AI, so nothing sounds different here." };
}

const PATTERNS = { "too easy": "Ask harder questions that take more than one step.", "too hard": "Start with easier questions, and build up from there.", "too vague": "Say exactly what each question wants, and how much to write.", wrong: "Check every answer against my material before using it.", "not in the material": "Only ask about what my material says." };
/** The reason that was given most, if it was given three times. */
export function patternIn(prompt: string) {
  const [reason, line, times] = Object.entries(PATTERNS).map(([why, said]) => [why, said, prompt.split(`because it was ${why}`).length - 1] as const).toSorted((a, b) => b[2] - a[2])[0]!;
  return times >= 3 && !prompt.includes(line) ? { line, why: `You marked ${times} things down because they were ${reason}.` } : { line: "", why: "" };
}
