import { routes } from '../../lib/routes';
import { Button, type ButtonProps } from '../../ui/button';
import { TextLink } from '../../ui/text-link';
import { PRODUCT_COPY } from '../copy';
import { ADD_LABEL } from './constants';
import type { AddToCartStatus } from './types';

export type AddToCartButtonProps = {
  status: AddToCartStatus;
  onAdd: () => void;
  /** The size shown is sold out: nothing to add. */
  soldOut?: boolean;
  /** Nothing to add yet (an empty box). */
  disabled?: boolean;
  size?: ButtonProps['size'];
};

/**
 * "הוספה לסל" with its result under it, in a live region that stays mounted
 * so every result is announced. The caller owns the request.
 */
export function AddToCartButton({
  status,
  onAdd,
  soldOut = false,
  disabled = false,
  size,
}: AddToCartButtonProps) {
  const pending = status.kind === 'pending';
  return (
    <div className="flex flex-col gap-1.5">
      <Button
        size={size}
        disabled={soldOut || disabled || pending}
        aria-busy={pending}
        onClick={onAdd}
      >
        {soldOut ? PRODUCT_COPY.soldOut : ADD_LABEL[status.kind]}
      </Button>
      <div
        role="status"
        aria-live="polite"
        className="text-center text-caption"
      >
        <AddResult status={status} />
      </div>
    </div>
  );
}

function AddResult({ status }: { status: AddToCartStatus }) {
  switch (status.kind) {
    case 'idle':
    case 'pending':
      return null;
    case 'done':
      return (
        <span className="font-bold text-success">
          {PRODUCT_COPY.addedToCart} ·{' '}
          <TextLink
            to={routes.cart()}
            className="inline-flex min-h-11 items-center"
          >
            {PRODUCT_COPY.toCart}
          </TextLink>
        </span>
      );
    case 'error':
      return <span className="font-bold text-danger">{status.message}</span>;
  }
}
