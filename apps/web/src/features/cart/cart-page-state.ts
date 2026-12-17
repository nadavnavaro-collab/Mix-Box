import type { CartView } from '@mixbox/contracts';

export type CartPageState =
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'empty' }
  | { kind: 'ready'; cart: CartView };

/** What /cart shows; a line hidden from this viewer still makes the cart not empty. */
export function cartPageState({
  isPending,
  isError,
  data,
}: {
  isPending: boolean;
  isError: boolean;
  data?: CartView;
}): CartPageState {
  if (isPending) return { kind: 'loading' };
  if (isError || !data) return { kind: 'error' };
  return data.boxes.length === 0 && data.items.length === 0
    ? { kind: 'empty' }
    : { kind: 'ready', cart: data };
}

/** Some line is left out of the totals: the totals say so. */
export const cartHasIssues = ({ boxes, items }: CartView) =>
  items.some((item) => item.issue !== null) ||
  boxes.some((box) => box.issues.length > 0);
