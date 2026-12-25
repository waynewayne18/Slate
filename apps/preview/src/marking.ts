export interface Scheme { question: string; markScheme: { index: number; point: string; marks: number }[]; studentAnswer: string }
interface Marks { points: { index: number; awarded: number; reason: string }[]; feedback: string }

/** How much of a point's wording earns all of its marks, and how much earns half of them. */
const FULL = 0.5, HALF = 0.3;
/** Too common to say what a text is about. */
export const PLAIN = new Set("a an and any are as at be because been but by can could did do does don't doesn't each every for from get gets give given gives go goes had has have how if in into is isn't it its itself just like makes many may might more most much must no not of on one only or other out over own said say same should so some such take taken takes than that the their them then there these they this those to too two up us use used uses using was way we were what when where which while who why will with would yet you your also both still mean means need needs become becomes say says without".split(" "));
/** Words on a line mean the same here. One that ends in * stands for everything that begins with it. */
const SAME = `
lose lost loss* drop* missing gone
resend* resent retransmi* again
send* sent transmit* pass* share* tell* return* back
reply* repli* respond* response answer* hear* ack acks acknowledg*
receiv* arriv* reach* got
late* delay* old slow*
know* find* learn* notic* realis* sure
think* see* treat* believe* regard*
another different else
straight* direct*
whole full entire* complete*
begin* start* initial* first
glitch* skip* jump* flicker*
timer* timeout* expire* ran run
half halve* halv*
fall* fell drop* back reset*
free space room left
buffer* full fill* overflow*
network* router* link*
work* guess* estimate* calculat*
hold* wait* block* stall* freez* frozen
show* play* display*
large* big* enough fit*
greater more higher bigger larger
host* usable address*
stor* remember* kept keep* sav* cach*
identifier id ids session*
separate* alone independent*
quick* soon fast* immediately
lower* reduc* short* decreas*
`.trim().split("\n").map((line) => new RegExp(`^(${line.replaceAll("*", ".*").replaceAll(" ", "|")})$`));

const plain = (text: string) => text.toLowerCase().replace(/(\d)[,\s](?=\d{3}\b)/g, "$1").replace(/’/g, "'");
const useful = (text: string) => [...new Set(plain(text).match(/\d+(?:\.\d+)*|[\p{L}']+/gu) ?? [])].filter((word) => !PLAIN.has(word));

/** The same word in another form, such as resend and resent. */
export function sameWord(a: string, b: string): boolean {
  const shorter = Math.min(a.length, b.length);
  let shared = 0;
  while (shared < shorter && a[shared] === b[shared]) shared++;
  return a === b || (shorter > 3 && !/\d/.test(a) && shared >= Math.max(4, shorter - 1));
}
const alike = (a: string, b: string) => sameWord(a, b) || SAME.some((group) => group.test(a) && group.test(b));

/** Repeating the question earns nothing, so its sentences are taken out of the answer. */
function ownWords(answer: string, question: string): string {
  const isCopied = (text: string) => useful(text).length > 3 && plain(question).includes(plain(text).trim());
  return isCopied(answer) ? "" : answer.split(/(?<=[.?!])\s+|\n/).filter((sentence) => !isCopied(sentence)).join("\n");
}

/**
 * Marks by looking for the words of each point, or for its pattern if it has one.
 * This can't read for meaning, but it is fair to a sensible answer and gives nothing for nonsense.
 */
export function mark({ question, markScheme, studentAnswer }: Scheme, patternFor: (point: string) => RegExp | undefined): Marks {
  const answer = ownWords(studentAnswer, question), said = useful(answer), asked = useful(question);
  const points = markScheme.map(({ index, point, marks }) => {
    const pattern = patternFor(point);
    if (pattern) return { index, awarded: pattern.test(answer) ? marks : 0, reason: pattern.test(answer) ? "Your answer has this." : "This isn't in your answer yet." };
    const wanted = useful(point).filter((word) => !asked.some((other) => sameWord(word, other)));
    const missing = wanted.filter((word) => !said.some((other) => alike(word, other)));
    const number = wanted.find((word) => /\d/.test(word));
    const share = !wanted.length || (number && missing.includes(number)) ? 0 : 1 - missing.length / wanted.length;
    const awarded = share >= FULL ? marks : share >= HALF ? Math.floor(marks / 2) : 0;
    const lacks = `It doesn't mention ${missing.slice(0, 2).map((word) => `“${word}”`).join(" or ")}.`;
    return { index, awarded, reason: awarded === marks ? "Your answer has this." : awarded ? `Part of this is there. ${lacks}` : share ? `Not quite there. ${lacks}` : "This isn't in your answer yet." };
  });
  const full = points.filter((p, i) => p.awarded === markScheme[i]!.marks).length;
  return { points, feedback: `${full === points.length ? "Every point is there." : `${full} of ${points.length} points are fully there.`} The preview only looks for the right words, while your own AI reads for meaning.` };
}
