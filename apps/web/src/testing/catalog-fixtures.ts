import type {
  Category,
  ProductDetail,
  ProductSummary,
  Variant,
} from '@mixbox/contracts';

/** Catalog data for the web tests. */

export const variant = (
  fields: Partial<Variant> & { id: number },
): Variant => ({
  label: '1.5 ל׳',
  price: 890,
  inStock: 10,
  images: [],
  ...fields,
});

export const cola: ProductSummary = {
  id: 1,
  urlName: 'cola',
  name: 'קולה',
  category: {
    id: 1,
    urlName: 'soft-drinks',
    name: 'שתייה קלה ומיקסרים',
    boxGroup: 'DRINKS',
  },
  subcategory: { id: 1, urlName: 'soft-drinks-classic', name: 'משקאות קלים' },
  fromPrice: 890,
  sizeCount: 3,
  defaultVariantId: 1,
  isInStock: true,
  isAgeRestricted: false,
  mainImage: {
    path: '/products/cola.jpg',
    alt: 'קולה',
    sourceUrl: '',
    author: '',
    license: 'CC0',
  },
  variants: [
    variant({ id: 1, label: '1.5 ל׳', price: 890, inStock: 42 }),
    variant({
      id: 3,
      label: '6×330 מ״ל',
      price: 2490,
      inStock: 2,
      images: [
        {
          path: '/products/cola-six.jpg',
          alt: 'קולה 6×330 מ״ל',
          sourceUrl: '',
          author: '',
          license: 'CC0',
        },
      ],
    }),
    variant({ id: 2, label: '2 ל׳', price: 1090, inStock: 0 }),
  ],
};

export const tonic: ProductSummary = {
  ...cola,
  id: 2,
  urlName: 'tonic-water',
  name: 'טוניק',
  fromPrice: 990,
  sizeCount: 1,
  defaultVariantId: 5,
  variants: [variant({ id: 5, price: 990 })],
};

export const colaDetail: ProductDetail = {
  ...cola,
  description: 'הקלאסיקה של כל ערב.',
  images: cola.mainImage ? [cola.mainImage] : [],
};

export const categories: Category[] = [
  {
    id: 1,
    urlName: 'soft-drinks',
    name: 'שתייה קלה ומיקסרים',
    boxGroup: 'DRINKS',
    subcategories: [],
    productCount: 12,
  },
  {
    id: 3,
    urlName: 'snacks',
    name: 'נשנושים',
    boxGroup: 'SNACKS',
    subcategories: [],
    productCount: 7,
  },
];
