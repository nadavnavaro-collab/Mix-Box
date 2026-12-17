import type { Category } from '@mixbox/contracts';
import { CATALOG_COPY } from '../../copy';

export type CategoryItem = {
  /** undefined is "all categories". */
  urlName?: string;
  name: string;
  /** undefined until the categories arrive: no count is better than a wrong 0. */
  productCount?: number;
};

/** "הכול" with the total, then each category with its own count. */
export function categoryItems(categories?: Category[]): CategoryItem[] {
  const all = { name: CATALOG_COPY.shop.allCategories };
  if (!categories) return [all];
  return [
    {
      ...all,
      productCount: categories.reduce((sum, c) => sum + c.productCount, 0),
    },
    ...categories.map(({ urlName, name, productCount }) => ({
      urlName,
      name,
      productCount,
    })),
  ];
}
