import { describe, expect, it } from 'vitest';
import { categories } from '../../../../testing/catalog-fixtures';
import { categoryItems } from './category-items';

describe('categoryItems', () => {
  it('starts with "הכול" and the total, then each category with its count', () => {
    expect(categoryItems(categories)).toEqual([
      { name: 'הכול', productCount: 19 },
      { urlName: 'soft-drinks', name: 'שתייה קלה ומיקסרים', productCount: 12 },
      { urlName: 'snacks', name: 'נשנושים', productCount: 7 },
    ]);
  });

  it('shows "הכול" without a count while the categories load', () => {
    expect(categoryItems(undefined)).toEqual([{ name: 'הכול' }]);
  });
});
