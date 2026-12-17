import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSearchStep } from './hooks';

describe('useSearchStep', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const renderStep = (searching: boolean) =>
    renderHook(({ on }) => useSearchStep(on), {
      initialProps: { on: searching },
    });

  it('starts at the first step', () => {
    const { result } = renderStep(true);
    expect(result.current).toBe(0);
  });

  it('advances about every 800 ms while searching', () => {
    const { result } = renderStep(true);
    act(() => vi.advanceTimersByTime(799));
    expect(result.current).toBe(0);
    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe(1);
    act(() => vi.advanceTimersByTime(800));
    expect(result.current).toBe(2);
  });

  it('keeps the last step current while the answer is late', () => {
    const { result } = renderStep(true);
    act(() => vi.advanceTimersByTime(10_000));
    expect(result.current).toBe(2);
  });

  it('does not move while not searching', () => {
    const { result } = renderStep(false);
    act(() => vi.advanceTimersByTime(5000));
    expect(result.current).toBe(0);
  });

  it('a new search starts again from the first step', () => {
    const { result, rerender } = renderStep(true);
    act(() => vi.advanceTimersByTime(2400));
    rerender({ on: false });
    rerender({ on: true });
    expect(result.current).toBe(0);
    act(() => vi.advanceTimersByTime(800));
    expect(result.current).toBe(1);
  });
});
