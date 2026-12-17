import type { ProductListQuery } from '@mixbox/contracts';
import { describe, expect, it, vi } from 'vitest';
import { cola } from '../../../../testing/catalog-fixtures';
import { resultsAnnouncement, shopResultsState } from './shop-results-state';

const answer = (
  data = [cola],
  query: ProductListQuery = {},
  total = data.length,
) => ({
  query,
  page: { data, meta: { page: 1, limit: 100, total } },
});

const ready = (fields: Partial<Parameters<typeof shopResultsState>[0]> = {}) =>
  shopResultsState({ isError: false, isPending: false, ...fields });

describe('shopResultsState', () => {
  it('reports an error first', () => {
    expect(
      shopResultsState({ isError: true, isPending: true, answer: answer() }),
    ).toEqual({ status: 'error' });
  });

  it('is loading until an answer arrives', () => {
    expect(shopResultsState({ isError: false, isPending: true })).toEqual({
      status: 'loading',
    });
  });

  it('is empty when the whole shop answers with nothing', () => {
    expect(ready({ answer: answer([], { sort: 'name' }) })).toEqual({
      status: 'empty',
    });
  });

  it('is no-matches when a narrowed query answers with nothing', () => {
    expect(ready({ answer: answer([], { search: 'xyz' }) })).toEqual({
      status: 'no-matches',
    });
  });

  it('is ready with the products, the total and the search they answer', () => {
    expect(ready({ answer: answer([cola], { search: 'קולה' }) })).toEqual({
      status: 'ready',
      products: [cola],
      total: 1,
      search: 'קולה',
    });
  });

  it('warns in development when the total is more than one page shows', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    ready({ answer: answer([cola], {}, 120) });
    expect(warn).toHaveBeenCalledWith(
      'Shop shows one page; total exceeds the page limit',
    );
    warn.mockRestore();
  });
});

describe('resultsAnnouncement', () => {
  it('says the count, "no matches" or "empty", and nothing while loading', () => {
    expect(
      resultsAnnouncement({
        status: 'ready',
        products: [cola],
        total: 1,
        search: 'קולה',
      }),
    ).toBe('מוצר אחד עבור "קולה"');
    expect(resultsAnnouncement({ status: 'no-matches' })).toBe(
      'לא מצאנו מוצרים שמתאימים',
    );
    expect(resultsAnnouncement({ status: 'empty' })).toBe(
      'אין כאן מוצרים כרגע',
    );
    expect(resultsAnnouncement({ status: 'loading' })).toBe('');
  });
});
