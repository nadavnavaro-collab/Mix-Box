import { describe, expect, it } from 'vitest';
import { CATALOG_COPY } from './copy';

describe('CATALOG_COPY.resultsText', () => {
  it('uses the singular for one product and the number before the plural', () => {
    expect(CATALOG_COPY.resultsText(1)).toBe('מוצר אחד');
    expect(CATALOG_COPY.resultsText(0)).toBe('0 מוצרים');
    expect(CATALOG_COPY.resultsText(12)).toBe('12 מוצרים');
  });

  it('adds the search text when searching', () => {
    expect(CATALOG_COPY.resultsText(12, 'קולה')).toBe('12 מוצרים עבור "קולה"');
  });
});

describe('CATALOG_COPY.shop.categoryLabel', () => {
  it('names the category with its count', () => {
    expect(CATALOG_COPY.shop.categoryLabel('נשנושים', 7)).toBe(
      'נשנושים, 7 מוצרים',
    );
    expect(CATALOG_COPY.shop.categoryLabel('משחקים', 1)).toBe(
      'משחקים, מוצר אחד',
    );
  });
});
