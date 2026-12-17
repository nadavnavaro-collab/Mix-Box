import {
  type CartView,
  type CheckoutLineId,
  checkoutLineId,
  isHiddenCartItem,
} from '@mixbox/contracts';

/** The names a line gets when the cart has none to give. */
export type LineNames = { customBox: string; hiddenItem: string };

export type ReviewRow = {
  id: CheckoutLineId;
  name: string;
  detail: { participants: number } | { size?: string; quantity: number };
  /** In agorot; null for a line hidden from this viewer, which shows no price. */
  total: number | null;
};

/** The cart's lines as the review lists them: boxes first, as the cart page does. */
export function reviewRows(cart: CartView, names: LineNames): ReviewRow[] {
  return [
    ...cart.boxes.map((box) => ({
      id: checkoutLineId.box(box.id),
      name: box.readyMade?.title ?? names.customBox,
      detail: { participants: box.participants },
      total: box.finalTotal,
    })),
    ...cart.items.map((item) =>
      isHiddenCartItem(item)
        ? {
            id: checkoutLineId.item(item.id),
            name: names.hiddenItem,
            detail: { quantity: item.quantity },
            total: null,
          }
        : {
            id: checkoutLineId.item(item.id),
            name: item.productName,
            detail: { size: item.variant.label, quantity: item.quantity },
            total: item.lineTotal,
          },
    ),
  ];
}

/** The name of a line the validate answer points at, if the cart has it. */
export const lineName = (
  cart: CartView,
  id: CheckoutLineId,
  names: LineNames,
): string | undefined =>
  reviewRows(cart, names).find((row) => row.id === id)?.name;
