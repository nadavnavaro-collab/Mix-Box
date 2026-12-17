import type { CartView } from '@mixbox/contracts';
import { routes } from '../../lib/routes';
import { Alert } from '../../ui/alert';
import { ButtonLink } from '../../ui/button-link';
import { PageState } from '../../ui/page-state';
import { PageTitle } from '../../ui/page-title';
import { cartErrorMessage } from './cart-error';
import { cartHasIssues, cartPageState } from './cart-page-state';
import { CartBoxCard } from './components/cart-box-card';
import { CartItemLine } from './components/cart-item-line';
import { CartTotals } from './components/cart-totals';
import { CART_COPY } from './copy';
import { useCart, useCartEdits } from './hooks';

/** /cart: every change answers the whole cart, which replaces what is shown. */
export function CartRoute() {
  const cart = useCart();
  const edits = useCartEdits();
  const state = cartPageState(cart);
  const copy = CART_COPY;

  switch (state.kind) {
    case 'loading':
      return <PageState kind="loading" label={copy.page.loading} />;
    case 'error':
      return <PageState kind="error" onRetry={() => void cart.refetch()} />;
    case 'empty':
      return (
        <>
          <PageTitle title={copy.page.title} />
          <PageState
            kind="empty"
            title={copy.empty.title}
            text={copy.empty.text}
          >
            <div className="flex flex-wrap justify-center gap-3">
              <ButtonLink to={routes.buildYourBox()}>
                {copy.empty.buildBox}
              </ButtonLink>
              <ButtonLink variant="secondary" to={routes.shop()}>
                {copy.empty.shop}
              </ButtonLink>
            </div>
          </PageState>
        </>
      );
    case 'ready':
      return (
        <CartPage
          cart={state.cart}
          busy={edits.pending}
          error={
            edits.error
              ? cartErrorMessage(edits.error, copy.errors.updateFailed)
              : undefined
          }
          onQuantity={edits.setQuantity}
          onRemoveItem={edits.removeItem}
          onRemoveBox={edits.removeBox}
        />
      );
  }
}

export type CartPageProps = {
  cart: CartView;
  /** A change is saving. */
  busy: boolean;
  /** The last change's refusal, in the shopper's words. */
  error?: string;
  onQuantity: (itemId: number, quantity: number) => void;
  onRemoveItem: (itemId: number) => void;
  onRemoveBox: (boxId: number) => void;
};

export function CartPage({
  cart,
  busy,
  error,
  onQuantity,
  onRemoveItem,
  onRemoveBox,
}: CartPageProps) {
  const copy = CART_COPY.page;
  return (
    <>
      <PageTitle title={copy.title} />
      {error && <Alert tone="danger" title={error} />}
      <div
        aria-busy={busy}
        className="flex flex-col gap-6 lg:flex-row lg:items-start"
      >
        <div className="flex min-w-0 flex-1 flex-col gap-8">
          {cart.boxes.length > 0 && (
            <section
              aria-labelledby="cart-boxes"
              className="flex flex-col gap-4"
            >
              <h2 id="cart-boxes" className="m-0 text-section font-extrabold">
                {copy.boxes}
              </h2>
              {cart.boxes.map((box) => (
                <CartBoxCard
                  key={box.id}
                  box={box}
                  busy={busy}
                  onRemove={() => onRemoveBox(box.id)}
                />
              ))}
            </section>
          )}
          {cart.items.length > 0 && (
            <section
              aria-labelledby="cart-items"
              className="flex flex-col gap-2"
            >
              <h2 id="cart-items" className="m-0 text-section font-extrabold">
                {copy.items}
              </h2>
              <ul aria-labelledby="cart-items" className="m-0 list-none p-0">
                {cart.items.map((item) => (
                  <CartItemLine
                    key={item.id}
                    item={item}
                    busy={busy}
                    onQuantity={(quantity) => onQuantity(item.id, quantity)}
                    onRemove={() => onRemoveItem(item.id)}
                  />
                ))}
              </ul>
            </section>
          )}
        </div>
        <CartTotals totals={cart.totals} hasIssues={cartHasIssues(cart)} />
      </div>
    </>
  );
}
