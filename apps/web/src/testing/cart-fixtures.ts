import type {
  CartBoxView,
  CartItemView,
  CartView,
  HiddenCartItemView,
} from '@mixbox/contracts';
import { boxItem } from './box-fixtures';
import { variant } from './catalog-fixtures';

/** Cart data for the web tests. */

export const looseCola = (
  fields: Partial<CartItemView> = {},
): CartItemView => ({
  id: 11,
  variantId: 3,
  productId: 1,
  productUrlName: 'cola',
  productName: 'קולה',
  variant: variant({ id: 3, label: '6×330 מ״ל', price: 2490, inStock: 5 }),
  image: null,
  unitPrice: 2490,
  quantity: 2,
  lineTotal: 4980,
  maxQuantity: 5,
  issue: null,
  ...fields,
});

export const hiddenLine: HiddenCartItemView = {
  id: 12,
  variantId: 40,
  quantity: 1,
  issue: { code: 'needs-age' },
};

export const cartBox = (fields: Partial<CartBoxView> = {}): CartBoxView => ({
  id: 21,
  readyMade: {
    urlName: 'pre-game',
    title: 'פרה־גיים',
    imagePath: '/boxes/pre-game.svg',
  },
  participants: 4,
  items: [
    boxItem({
      productName: 'מיקס מוקטיילים',
      productUrlName: 'mocktail-mix',
      variant: variant({ id: 9, label: '1 ל׳', price: 3900 }),
      packages: 2,
      total: 7800,
    }),
  ],
  regularTotal: 20000,
  discountRate: 10,
  finalTotal: 18000,
  isFull: true,
  issues: [],
  ...fields,
});

export const emptyCart: CartView = {
  boxes: [],
  items: [],
  totals: { regularTotal: 0, discount: 0, finalTotal: 0, itemCount: 0 },
};

export const cartWith = (fields: Partial<CartView> = {}): CartView => ({
  boxes: [cartBox()],
  items: [looseCola()],
  totals: {
    regularTotal: 24980,
    discount: 2000,
    finalTotal: 22980,
    itemCount: 3,
  },
  ...fields,
});
