import type { NoteBlock } from "@slate/shared";
import { PLAIN, sameWord } from "./marking.ts";
import type { Sample, SampleCategory, SampleConcept } from "./sample.ts";

const FROM_NOTES = "_This is the preview, so the reply comes straight from the sample notes. In the app, your AI answers the question you asked._";
const NO_NOTES = "This is the preview, and no AI is connected to it, so I can't read what you added. In the app, your AI answers here from your own material.\n\nThe sample topics have replies you can try. Open **Computer networks** and ask about slow start.";
const words = (text: string) => [...new Set(text.toLowerCase().match(/\p{L}{3,}|\p{N}{2,}/gu) ?? [])];
/** They say how to answer, not what about. */
const HOW = words("about again between compare difference different easier example examples explain five four happen happens harder help know please question questions show simple simply tell three understand want work works write");
const keywords = (text: string) => words(text).filter((word) => !PLAIN.has(word) && !HOW.includes(word));
/** How many of the words a text has. */
const count = (asked: string[], text: string) => { const there = words(text); return asked.filter((word) => there.some((other) => sameWord(word, other))).length; };

/** What the tutor says in the preview: a request for questions goes to the app, and anything else is answered from the notes. */
export function replyTo(sample: Sample | undefined, said: string, before: string): string {
  if (!sample) return NO_NOTES;
  const found = find(sample, said) ?? find(sample, before);
  if (/\b(quiz|test) me\b|\b(more|make|add|write|give|create|another|extra|harder|easier|some)\b.*\bquestions?\b/i.test(said)) {
    const named = sample.categories.find((c) => said.toLowerCase().includes(c.name.toLowerCase()));
    return `MAKE_QUESTIONS | ${(named ?? found?.category ?? sample.categories[0]!).name} | ${said}`;
  }
  if (!found) return `This is the preview, so I can only answer from this topic's notes. Try asking about one of these:\n\n${sample.categories.flatMap((c) => c.concepts).map((c) => `- ${c.name}`).join("\n")}\n\nYou can also ask me for more questions on ${sample.categories[0]!.name}.`;
  return `${answerFrom(found.concept, said)}\n\n${FROM_NOTES}`;
}

function find(sample: Sample, text: string): { category: SampleCategory; concept: SampleConcept } | undefined {
  const asked = keywords(text);
  const score = ({ name, summary, cards, notes }: SampleConcept) => 3 * count(asked, name) + count(asked, [summary, ...cards.flat(), ...notes.map(asMarkdown)].join(" "));
  const best = sample.categories.flatMap((category) => category.concepts.map((concept) => ({ category, concept, score: score(concept) }))).sort((a, b) => b.score - a.score)[0];
  return best && best.score > 0 ? best : undefined;
}

/** The answer of the card that asks nearly the same, and then the notes that mention it. */
function answerFrom({ name, cards, notes }: SampleConcept, said: string): string {
  const asked = keywords(said).filter((word) => !count([word], name));
  const [front, back] = [...cards].sort((a, b) => count(asked, b[0]) - count(asked, a[0]))[0]!;
  const wantsExample = /\bexamples?\b/i.test(said);
  const fitting = notes.filter((block) => wantsExample ? block.kind === "example" || block.kind === "code" : count(asked, asMarkdown(block)) > 0);
  const chosen = (fitting.length ? fitting : notes).slice(0, 3).map(asMarkdown);
  return [...(asked.length && !wantsExample && count(asked, front) * 2 > asked.length ? [`**${front}** ${back}`] : []), ...chosen].join("\n\n");
}

function asMarkdown(block: NoteBlock): string {
  if (block.kind === "bullets") return block.items.map((item) => `- ${item}`).join("\n");
  if (block.kind === "code") return `\`\`\`\n${block.text}\n\`\`\``;
  if (block.kind === "example") return `**Example.** ${block.text}`;
  return block.kind === "added" && block.sourceUrl ? `${block.text} ([${block.sourceTitle}](${block.sourceUrl}))` : block.text;
}
