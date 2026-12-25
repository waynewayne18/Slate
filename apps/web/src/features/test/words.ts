const list = new Intl.ListFormat("en-GB");
/** "questions 2, 5 and 7 to 12". The numbers must be in order. */
function questionNumbers(numbers: readonly number[]): string {
  const runs: [first: number, last: number][] = [];
  for (const n of numbers) { const run = runs.at(-1); if (run && n === run[1] + 1) run[1] = n; else runs.push([n, n]); }
  const parts = runs.flatMap(([first, last]) => (last - first < 2 ? numbers.filter((n) => n >= first && n <= last).map(String) : [`${first} to ${last}`]));
  return `${numbers.length === 1 ? "question" : "questions"} ${list.format(parts)}`;
}

/** Which questions have no answer. */
export function blanks(numbers: readonly number[], questions: number): string {
  if (!numbers.length) return questions === 1 ? "The question has an answer." : `All ${questions} questions have an answer.`;
  if (numbers.length === questions) return questions === 1 ? "The question is still blank." : `All ${questions} questions are still blank.`;
  return `${upperFirst(questionNumbers(numbers))} ${numbers.length === 1 ? "is" : "are"} still blank.`;
}
export const toComeBackTo = (numbers: readonly number[]) => (numbers.length ? `You flagged ${questionNumbers(numbers)} to come back to.` : undefined);

/** Time is only counted in seconds near the end. Until then a changing number would be a distraction. */
export const WARN_MS = 5 * 60_000;
export function timeLeft(ms: number): string {
  if (ms > WARN_MS) return `${Math.ceil(ms / 60_000)} minutes left`;
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")} left`;
}
/** Said once, when the last minutes begin or when a paper is opened during them. */
export function warning(ms: number): string {
  const minutes = Math.round(ms / 60_000);
  return `${minutes < 1 ? "Less than a minute" : minutes === 1 ? "One minute" : `${minutes} minutes`} left. The test hands itself in when the time is up.`;
}

const upperFirst = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
