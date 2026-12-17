import { describe, expect, it } from 'vitest';
import { isNarrowed, NARROWING_PARAMS } from './list-query';

describe('isNarrowed', () => {
  it('is false for the whole catalog, in any order', () => {
    expect(isNarrowed({})).toBe(false);
    expect(isNarrowed({ sort: 'name', pagination: { limit: 100 } })).toBe(
      false,
    );
  });

  it.each([
    ['a search', { search: 'קולה' }],
    ['a category', { filters: { category: 'snacks' } }],
    ['in stock only', { filters: { inStock: true } }],
  ])('is true with %s', (_, query) => {
    expect(isNarrowed(query)).toBe(true);
  });
});

describe('NARROWING_PARAMS', () => {
  it('lists the URL parameters a clear removes, never the sort', () => {
    expect(NARROWING_PARAMS).toEqual(['category', 'inStock', 'q']);
  });
});
