/**
 * Settles like `work`, but never before `ms` have passed: a quick answer (or
 * failure) waits out the minimum, a slow one is passed on as soon as it comes.
 * Lets a short progress display read as work instead of flashing by.
 */
export async function atLeast<T>(work: Promise<T>, ms: number): Promise<T> {
  const [result] = await Promise.allSettled([
    work,
    new Promise<void>((resolve) => setTimeout(resolve, ms)),
  ]);
  if (result.status === 'rejected') throw result.reason;
  return result.value;
}
