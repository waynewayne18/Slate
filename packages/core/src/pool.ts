/** Runs jobs a few at a time. After a failure no new job starts, and the first error is thrown once the running ones end. */
export async function runPool(jobs: readonly (() => Promise<void>)[], size: number): Promise<void> {
  const queue = [...jobs];
  const errors: unknown[] = [];
  const worker = async () => {
    while (queue.length && !errors.length) await queue.shift()!().catch((error: unknown) => { errors.push(error); });
  };
  await Promise.all(Array.from({ length: size }, worker));
  if (errors.length) throw errors[0];
}
