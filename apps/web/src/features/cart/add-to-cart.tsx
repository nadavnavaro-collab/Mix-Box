import {
  type CartBoxRequest,
  isSoldOut,
  type Variant,
} from '@mixbox/contracts';
import {
  AddToCartButton,
  type AddToCartStatus,
} from '../../components/add-to-cart-button';
import { useEffect } from 'react';
import type { ButtonProps } from '../../ui/button';
import { cartErrorMessage } from './cart-error';
import { useAddBox, useAddItem } from './hooks';

type WriteState = { isPending: boolean; isSuccess: boolean; error: unknown };

/** The button's status from its mutation. */
export function addStatus({
  isPending,
  isSuccess,
  error,
}: WriteState): AddToCartStatus {
  if (isPending) return { kind: 'pending' };
  if (error) return { kind: 'error', message: cartErrorMessage(error) };
  return isSuccess ? { kind: 'done' } : { kind: 'idle' };
}

/** How long "נוסף לסל" stays before the button is plain again. */
export const ADDED_SHOWN_MS = 3000;

/**
 * The add's result is about one request: it goes 3 seconds after a success,
 * and as soon as the request changes (another size, an edited box).
 */
function useResultFor(
  add: { isSuccess: boolean; reset: () => void },
  requestKey: string,
) {
  const { isSuccess, reset } = add;
  useEffect(() => {
    if (!isSuccess) return;
    const timer = setTimeout(reset, ADDED_SHOWN_MS);
    return () => clearTimeout(timer);
  }, [isSuccess, reset]);
  useEffect(() => reset(), [requestKey, reset]);
}

export type AddItemButtonProps = {
  variant: Variant;
  size?: ButtonProps['size'];
};

/** Adds one of a size to the cart; a new size starts without the last result. */
export function AddItemButton({ variant, size }: AddItemButtonProps) {
  const add = useAddItem();
  useResultFor(add, String(variant.id));
  return (
    <AddToCartButton
      status={addStatus(add)}
      soldOut={isSoldOut(variant)}
      size={size}
      onAdd={() => add.mutate({ variantId: variant.id, quantity: 1 })}
    />
  );
}

export type AddBoxButtonProps = {
  box: CartBoxRequest;
  size?: ButtonProps['size'];
};

/** Adds the box as it is now; two adds are two boxes. */
export function AddBoxButton({ box, size }: AddBoxButtonProps) {
  const add = useAddBox();
  useResultFor(add, JSON.stringify(box));
  return (
    <AddToCartButton
      status={addStatus(add)}
      disabled={box.lines.length === 0}
      size={size}
      onAdd={() => add.mutate(box)}
    />
  );
}
