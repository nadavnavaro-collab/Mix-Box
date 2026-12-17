import {
  type CartView,
  type CheckoutValidateRequest,
  checkoutLineId,
  isHiddenCartItem,
} from '@mixbox/contracts';

/**
 * What the cart page showed, for validate to compare: each box by its final
 * total, each loose line by its line total. A line hidden from this viewer
 * showed no price, so there is nothing to compare; it still blocks checkout.
 */
export function shownCart(cart: CartView): CheckoutValidateRequest {
  return {
    shownTotal: cart.totals.finalTotal,
    shownLines: [
      ...cart.boxes.map((box) => ({
        id: checkoutLineId.box(box.id),
        price: box.finalTotal,
      })),
      ...cart.items.flatMap((item) =>
        isHiddenCartItem(item)
          ? []
          : [{ id: checkoutLineId.item(item.id), price: item.lineTotal }],
      ),
    ],
  };
}

/** A line hidden from this viewer still makes the cart not empty. */
export const isEmptyCart = ({ boxes, items }: CartView) =>
  boxes.length === 0 && items.length === 0;
