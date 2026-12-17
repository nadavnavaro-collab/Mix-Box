import type { AddVariantToCart } from '../../../../components/add-to-cart-button';
import { ProductCard } from '../../../../components/product-card';
import { Button } from '../../../../ui/button';
import { PageState } from '../../../../ui/page-state';
import { CATALOG_COPY } from '../../copy';
import { ProductGrid } from '../product-grid';
import {
  resultsAnnouncement,
  type ShopResultsState,
} from './shop-results-state';

export type ShopResultsProps = {
  state: ShopResultsState;
  onRetry: () => void;
  onClearFilters: () => void;
  /** Each card's cart button; the app passes the cart's. */
  addToCart?: AddVariantToCart;
};

/** The result line is a live region that stays mounted, so every change is announced. */
export function ShopResults({
  state,
  onRetry,
  onClearFilters,
  addToCart,
}: ShopResultsProps) {
  return (
    <>
      <p
        aria-live="polite"
        className={
          state.status === 'ready' ? 'm-0 text-body text-ink-soft' : 'sr-only'
        }
      >
        {resultsAnnouncement(state)}
      </p>
      <ShopResultsBody
        state={state}
        onRetry={onRetry}
        onClearFilters={onClearFilters}
        addToCart={addToCart}
      />
    </>
  );
}

function ShopResultsBody({
  state,
  onRetry,
  onClearFilters,
  addToCart,
}: ShopResultsProps) {
  switch (state.status) {
    case 'error':
      return <PageState kind="error" onRetry={onRetry} />;
    case 'loading':
      return (
        <PageState kind="loading" label={CATALOG_COPY.shop.loadingProducts} />
      );
    case 'empty':
      return (
        <PageState
          kind="empty"
          title={CATALOG_COPY.shop.emptyTitle}
          text={CATALOG_COPY.shop.emptyText}
        />
      );
    case 'no-matches':
      return (
        <PageState
          kind="empty"
          title={CATALOG_COPY.shop.noMatchesTitle}
          text={CATALOG_COPY.shop.noMatchesText}
        >
          <Button onClick={onClearFilters}>
            {CATALOG_COPY.shop.clearFilters}
          </Button>
        </PageState>
      );
    case 'ready':
      return (
        <ProductGrid>
          {state.products.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              addToCart={addToCart}
            />
          ))}
        </ProductGrid>
      );
  }
}
