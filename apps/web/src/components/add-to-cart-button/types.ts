import type { CartBoxRequest, Variant } from '@mixbox/contracts';
import type { ReactNode } from 'react';

/** Where the last add stands: saving, added, or refused with a message to show. */
export type AddToCartStatus =
  | { kind: 'idle' }
  | { kind: 'pending' }
  | { kind: 'done' }
  | { kind: 'error'; message: string };

/**
 * The cart button for a size, as the app passes it to the pieces that show
 * one (product card, product page); they hand it the size on screen.
 */
export type AddVariantToCart = (variant: Variant) => ReactNode;

/**
 * The cart button for a box, as the app passes it to the box view and the
 * editor; they hand it the box as it is now.
 */
export type AddBoxToCart = (box: CartBoxRequest) => ReactNode;
