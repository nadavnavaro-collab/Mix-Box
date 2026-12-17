import { isSoldOut, type ProductDetail, type Variant } from '@mixbox/contracts';
import type { ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { AddVariantToCart } from '../../components/add-to-cart-button';
import { PRODUCT_COPY } from '../../components/copy';
import { PriceTag } from '../../components/price-tag';
import { ProductImage } from '../../components/product-image';
import { ProductTile } from '../../components/product-tile';
import { StockBadge } from '../../components/stock-badge';
import { VariantSelector } from '../../components/variant-selector';
import { isNotFound } from '../../lib/api-client';
import { routes } from '../../lib/routes';
import { hasSeveralSizes, imageFor } from '../../lib/variants';
import { PageState } from '../../ui/page-state';
import { PageTitle } from '../../ui/page-title';
import { SimilarProducts } from './components/similar-products';
import { VariantThumbnails } from './components/variant-thumbnails';
import { CATALOG_COPY } from './copy';
import { useProduct, useSelectedVariant, useSimilarProducts } from './hooks';

export type ProductRouteProps = {
  /** Shown under "not found"; the app passes the 18+ hint (a hidden product is a 404 too). */
  notFoundHint?: ReactNode;
  /** The cart button, given the selected size; the app passes the cart's. */
  addToCart?: AddVariantToCart;
};

/** /products/:urlName: the chosen size is kept in the URL (?size=<variant id>). */
export function ProductRoute({ notFoundHint, addToCart }: ProductRouteProps) {
  const { urlName = '' } = useParams();
  const product = useProduct(urlName);
  const similar = useSimilarProducts(urlName);
  const [selected, select] = useSelectedVariant(product.data);

  if (product.isPending) return <PageState kind="loading" />;
  if (isNotFound(product.error)) {
    return <PageState kind="not-found">{notFoundHint}</PageState>;
  }
  if (product.isError) {
    return <PageState kind="error" onRetry={() => void product.refetch()} />;
  }

  return (
    <>
      <ProductPage
        product={product.data}
        selected={selected ?? product.data.variants[0]}
        onSelect={select}
        addToCart={addToCart}
      />
      <SimilarProducts products={similar.data ?? []} />
    </>
  );
}

export type ProductPageProps = {
  product: ProductDetail;
  selected: Variant;
  onSelect: (variant: Variant) => void;
  addToCart?: AddVariantToCart;
};

export function ProductPage({
  product,
  selected,
  onSelect,
  addToCart,
}: ProductPageProps) {
  const multi = hasSeveralSizes(product);
  const soldOut = isSoldOut(selected);

  return (
    <>
      <nav
        aria-label={CATALOG_COPY.product.breadcrumbs}
        className="flex flex-wrap gap-2 text-caption text-ink-soft"
      >
        <Link to={routes.shop()} className="text-ink-soft">
          {CATALOG_COPY.product.shop}
        </Link>
        <span aria-hidden="true">›</span>
        <Link
          to={routes.shop(product.category.urlName)}
          className="text-ink-soft"
        >
          {product.category.name}
        </Link>
        <span aria-hidden="true">›</span>
        <span aria-current="page" className="font-semibold text-ink">
          {product.name}
        </span>
      </nav>

      <section className="flex flex-col gap-8 lg:flex-row lg:items-start lg:gap-12">
        <div className="flex flex-col gap-3.5 lg:flex-1">
          <ProductTile boxGroup={product.category.boxGroup} size="hero">
            <ProductImage
              image={imageFor(selected, product)}
              name={product.name}
              size="lg"
              dimmed={soldOut}
            />
            <StockBadge variant={selected} className="absolute top-4 right-4" />
          </ProductTile>
          {multi && (
            <VariantThumbnails
              variants={product.variants}
              selectedId={selected.id}
              onSelect={onSelect}
              name={product.name}
              product={product}
            />
          )}
        </div>

        <div className="flex flex-col gap-5 lg:flex-1">
          <span className="text-caption font-semibold text-brand">
            {product.subcategory.name}
          </span>
          <PageTitle title={product.name} />
          <p className="m-0 text-lead leading-relaxed text-ink-body">
            {product.description}
          </p>
          <div className="flex items-baseline gap-3">
            <PriceTag amount={selected.price} size="lg" />
            <span className="text-body text-ink-soft">{selected.label}</span>
          </div>

          {multi && (
            <fieldset className="m-0 flex flex-col gap-2.5 border-0 p-0">
              <legend className="mb-2.5 text-body font-bold">
                {CATALOG_COPY.product.sizeLegend}
              </legend>
              <VariantSelector
                variants={product.variants}
                selectedId={selected.id}
                onSelect={onSelect}
                label={PRODUCT_COPY.chooseSize(product.name)}
                size="md"
              />
            </fieldset>
          )}
          {addToCart?.(selected)}
        </div>
      </section>
    </>
  );
}
