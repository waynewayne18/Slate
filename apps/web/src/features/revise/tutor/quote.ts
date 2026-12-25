const LONGEST = 600;

/** Text picked out of the notes, without the gaps between paragraphs. A long passage is cut, because the tutor has the material anyway. */
export function tidyQuote(selected: string): string {
  const text = selected.replace(/\r/g, "").replace(/\n\s*\n+/g, "\n").trim();
  return text.length > LONGEST ? `${text.slice(0, LONGEST).replace(/\s+\S*$/, "")}…` : text;
}

/** One message from a quote and what the student wrote about it. The quote goes first, in lines starting with "> ". */
export const joinQuote = (quote: string, text: string) => [quote && quote.split("\n").map((line) => `> ${line}`).join("\n"), text.trim()].filter(Boolean).join("\n\n");

/** Takes such a message apart again. */
export function splitQuote(message: string): { quote: string; text: string } {
  const lines = message.split("\n");
  const own = lines.findIndex((line) => !line.startsWith(">"));
  const quoted = own < 0 ? lines : lines.slice(0, own);
  return { quote: quoted.map((line) => line.replace(/^> ?/, "")).join("\n"), text: lines.slice(quoted.length).join("\n").trim() };
}
