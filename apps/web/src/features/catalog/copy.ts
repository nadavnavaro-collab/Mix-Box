import type { ProductSort } from '@mixbox/contracts';

/** "מוצר אחד", "12 מוצרים". */
const productCount = (count: number) =>
  count === 1 ? 'מוצר אחד' : `${count} מוצרים`;

export const CATALOG_COPY = {
  shop: {
    title: 'החנות',
    subtitle: 'לא צריכים בוקס שלם? קחו בדיוק מה שחסר לכם.',
    categoryHeading: 'קטגוריה',
    allCategories: 'הכול',
    productsRegion: 'מוצרים',
    loadingProducts: 'טוענים מוצרים…',
    emptyTitle: 'אין כאן מוצרים כרגע',
    emptyText: 'מוצרים חדשים יגיעו בקרוב.',
    filtersRegion: 'סינון',
    searchLabel: 'חיפוש',
    searchPlaceholder: 'למשל: צ׳יפס, קרח, משחק',
    inStockOnly: 'רק מוצרים במלאי',
    sortLabel: 'מיון',
    defaultSort: 'לפי קטגוריה',
    sorts: {
      priceAsc: 'מחיר: מהנמוך לגבוה',
      priceDesc: 'מחיר: מהגבוה לנמוך',
      name: 'לפי שם',
    } satisfies Record<ProductSort, string>,
    /** The category button's name for screen readers: "נשנושים, 7 מוצרים". */
    categoryLabel: (name: string, count?: number) =>
      count === undefined ? name : `${name}, ${productCount(count)}`,
    noMatchesTitle: 'לא מצאנו מוצרים שמתאימים',
    noMatchesText: 'נסו מילה אחרת, או נקו את הסינון.',
    clearFilters: 'ניקוי הסינון',
  },
  product: {
    breadcrumbs: 'פירורי לחם',
    shop: 'חנות',
    sizeLegend: 'גודל',
    sizeImages: 'תמונות לפי גודל',
    sizeImage: (label: string) => `תמונה: ${label}`,
    similarTitle: 'מוצרים דומים',
  },
  /** "12 מוצרים", or "12 מוצרים עבור "קולה"" while searching. */
  resultsText: (count: number, search?: string) =>
    `${productCount(count)}${search ? ` עבור "${search}"` : ''}`,
} as const;
