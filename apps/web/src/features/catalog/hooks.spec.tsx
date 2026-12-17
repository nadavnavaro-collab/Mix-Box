import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { colaDetail } from '../../testing/catalog-fixtures';
import { SEARCH_DELAY_MS, useSearchText, useSelectedVariant } from './hooks';

function renderSelected(url: string, product = colaDetail) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={[url]}>{children}</MemoryRouter>
  );
  return renderHook(
    () => ({ selection: useSelectedVariant(product), location: useLocation() }),
    { wrapper },
  );
}

describe('useSelectedVariant', () => {
  it('selects the default size without a ?size=', () => {
    const { result } = renderSelected('/products/cola');
    expect(result.current.selection[0]?.id).toBe(1);
    expect(result.current.location.search).toBe('');
  });

  it('selects the size in the URL', () => {
    const { result } = renderSelected('/products/cola?size=3');
    expect(result.current.selection[0]?.id).toBe(3);
  });

  it('replaces a sold-out size in the URL with the default', () => {
    const { result } = renderSelected('/products/cola?size=2');
    expect(result.current.selection[0]?.id).toBe(1);
    expect(result.current.location.search).toBe('?size=1');
  });

  it('keeps a new pick in the URL', () => {
    const { result } = renderSelected('/products/cola?ref=shop');
    // variants are in size order: 1.5 ל׳ (1), 6×330 מ״ל (3), 2 ל׳ (2)
    act(() => result.current.selection[1](colaDetail.variants[1]));
    expect(result.current.selection[0]?.id).toBe(3);
    expect(result.current.location.search).toBe('?ref=shop&size=3');
  });

  it('selects nothing until the product arrives', () => {
    const { result } = renderHook(() => useSelectedVariant(undefined), {
      wrapper: ({ children }) => <MemoryRouter>{children}</MemoryRouter>,
    });
    expect(result.current[0]).toBeUndefined();
  });
});

describe('useSearchText', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const renderText = (search?: string) => {
    const setSearch = vi.fn();
    const view = renderHook(({ q }) => useSearchText(q, setSearch), {
      initialProps: { q: search },
    });
    return { ...view, setSearch };
  };

  it('starts from the URL and does not write it back', () => {
    const { result, setSearch } = renderText('קולה');
    expect(result.current[0]).toBe('קולה');
    act(() => vi.advanceTimersByTime(SEARCH_DELAY_MS));
    expect(setSearch).not.toHaveBeenCalled();
  });

  it('waits half a second, so a normal typing pace sends one request, not one per letter', () => {
    const { result, setSearch } = renderText();
    act(() => result.current[1]('קולה'));
    act(() => vi.advanceTimersByTime(499));
    expect(setSearch).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(setSearch).toHaveBeenCalledWith('קולה');
  });

  it('writes the trimmed text once typing stops, not on every key', () => {
    const { result, setSearch } = renderText();
    act(() => result.current[1]('קו'));
    act(() => vi.advanceTimersByTime(SEARCH_DELAY_MS - 1));
    act(() => result.current[1]('קולה '));
    act(() => vi.advanceTimersByTime(SEARCH_DELAY_MS - 1));
    expect(setSearch).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(setSearch).toHaveBeenCalledTimes(1);
    expect(setSearch).toHaveBeenCalledWith('קולה');
  });

  it('keeps a trailing space when the URL catches up', () => {
    const { result, rerender } = renderText();
    act(() => result.current[1]('קוקה '));
    rerender({ q: 'קוקה' });
    expect(result.current[0]).toBe('קוקה ');
  });

  it('follows the URL when it changes elsewhere (clear, Back)', () => {
    const { result, rerender, setSearch } = renderText('קולה');
    rerender({ q: undefined });
    expect(result.current[0]).toBe('');
    act(() => vi.advanceTimersByTime(SEARCH_DELAY_MS));
    expect(setSearch).not.toHaveBeenCalled();
  });

  it('clears the search when the box is emptied', () => {
    const { result, setSearch } = renderText('קולה');
    act(() => result.current[1]('  '));
    act(() => vi.advanceTimersByTime(SEARCH_DELAY_MS));
    expect(setSearch).toHaveBeenCalledWith(undefined);
  });
});
