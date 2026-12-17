import { PRODUCT_COPY } from '../copy';
import type { AddToCartStatus } from './types';

/** The button's label per state; sold out is decided before the status. */
export const ADD_LABEL = {
  idle: PRODUCT_COPY.addToCart,
  pending: PRODUCT_COPY.addingToCart,
  done: PRODUCT_COPY.addToCart,
  error: PRODUCT_COPY.addToCart,
} satisfies Record<AddToCartStatus['kind'], string>;
