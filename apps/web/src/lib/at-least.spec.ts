import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { atLeast } from './at-least';

/** Settles `promise` into a readable box, so a test can check it without awaiting. */
function watch<T>(promise: Promise<T>) {
  const box: { settled: boolean; value?: T; error?: unknown } = {
    settled: false,
  };
  promise.then(
    (value) => Object.assign(box, { settled: true, value }),
    (error: unknown) => Object.assign(box, { settled: true, error }),
  );
  return box;
}

describe('atLeast', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('holds a quick answer until the minimum has passed', async () => {
    const box = watch(atLeast(Promise.resolve('answer'), 2400));
    await vi.advanceTimersByTimeAsync(2399);
    expect(box.settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(box).toEqual({ settled: true, value: 'answer' });
  });

  it('gives a slow answer as soon as it arrives', async () => {
    let answer: (value: string) => void = () => undefined;
    const box = watch(
      atLeast(new Promise<string>((resolve) => (answer = resolve)), 2400),
    );
    await vi.advanceTimersByTimeAsync(5000);
    expect(box.settled).toBe(false);
    answer('late');
    await vi.advanceTimersByTimeAsync(0);
    expect(box).toEqual({ settled: true, value: 'late' });
  });

  it('holds a quick failure for the same minimum, then rejects with it', async () => {
    const failure = new Error('busy');
    const box = watch(atLeast(Promise.reject(failure), 2400));
    await vi.advanceTimersByTimeAsync(2399);
    expect(box.settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(box).toEqual({ settled: true, error: failure });
  });

  it('adds no wait when the minimum is zero', async () => {
    const box = watch(atLeast(Promise.resolve(1), 0));
    await vi.advanceTimersByTimeAsync(0);
    expect(box).toEqual({ settled: true, value: 1 });
  });
});
