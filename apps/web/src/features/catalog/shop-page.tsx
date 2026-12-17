import type { Category, ProductListQuery } from '@mixbox/contracts';
import type { ReactNode } from 'react';
import type { AddVariantToCart } from '../../components/add-to-cart-button';
import { PageTitle } from '../../ui/page-title';
import {
  ShopResults,
  shopResultsState,
  type ShopResultsState,
} from './components/shop-results';
import { ShopFilters } from './components/shop-filters';
import { CATALOG_COPY } from './copy';
import {
  type ShopFilterActions,
  useCategories,
  useProductListQuery,
  useProducts,
} from './hooks';

export type ShopRouteProps = {
  /** Shown above the products; the app passes the 18+ banner. */
  banner?: ReactNode;
  /** Each card's cart button; the app passes the cart's. */
  addToCart?: AddVariantToCart;
};

/** /shop: search, category, stock and sort are kept in the URL, so links can be shared. */
export function ShopRoute({ banner, addToCart }: ShopRouteProps) {
  const { query, actions } = useProductListQuery();
  const categories = useCategories();
  const products = useProducts(query);

  return (
    <ShopPage
      banner={banner}
      addToCart={addToCart}
      categories={categories.data}
      query={query}
      actions={actions}
      results={shopResultsState({
        isError: products.isError || categories.isError,
        isPending: products.isPending,
        answer: products.data,
      })}
      isUpdating={products.isPlaceholderData}
      onRetry={() => {
        void categories.refetch();
        void products.refetch();
      }}
    />
  );
}

export type ShopPageProps = {
  banner?: ReactNode;
  /** undefined while loading: the counts are not known yet. */
  categories?: Category[];
  query: ProductListQuery;
  actions: ShopFilterActions;
  results: ShopResultsState;
  /** The results shown are the previous query's while the next one loads. */
  isUpdating?: boolean;
  onRetry: () => void;
  addToCart?: AddVariantToCart;
};

export function ShopPage({
  banner,
  categories,
  query,
  actions,
  results,
  isUpdating = false,
  onRetry,
  addToCart,
}: ShopPageProps) {
  return (
    <>
      <PageTitle
        title={CATALOG_COPY.shop.title}
        subtitle={CATALOG_COPY.shop.subtitle}
      />
      {banner}
      <div className="flex flex-col gap-6 md:flex-row md:items-start md:gap-8">
        <ShopFilters categories={categories} query={query} actions={actions} />
        <section
          aria-label={CATALOG_COPY.shop.productsRegion}
          aria-busy={isUpdating}
          className="flex min-w-0 flex-1 flex-col gap-4"
        >
          <ShopResults
            state={results}
            onRetry={onRetry}
            onClearFilters={actions.clearFilters}
            addToCart={addToCart}
          />
        </section>
      </div>
    </>
  );
}
