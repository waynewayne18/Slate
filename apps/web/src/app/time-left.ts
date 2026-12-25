/** Whole minutes, because the parts of a topic never take exactly as long as expected. */
export function timeLeft(seconds: number): string {
  const minutes = Math.ceil(seconds / 60);
  return minutes < 1 ? "Nearly ready" : minutes === 1 ? "About a minute left" : `About ${minutes} minutes left`;
}
