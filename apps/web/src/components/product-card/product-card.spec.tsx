import type { ProductSummary, Variant } from '@mixbox/contracts';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { cola, tonic } from '../../testing/catalog-fixtures';
import { ProductCard, type ProductCardProps } from './product-card';

const renderCard = (
  product: ProductSummary,
  addToCart?: ProductCardProps['addToCart'],
) =>
  render(
    <MemoryRouter>
      <ProductCard product={product} addToCart={addToCart} />
    </MemoryRouter>,
  );

/** A stand-in for the cart's button: names the size it was given. */
const cartSlot = (variant: Variant) => (
  <button type="button">{`לסל: ${variant.label}`}</button>
);

describe('ProductCard', () => {
  it('shows "החל מ־" and the size picker for a product with several sizes', () => {
    renderCard(cola);
    expect(screen.getByRole('heading', { name: 'קולה' })).toBeInTheDocument();
    expect(screen.getByText(/החל מ־/)).toBeInTheDocument();
    expect(
      screen.getByRole('group', { name: 'בחירת גודל: קולה' }),
    ).toBeInTheDocument();
    expect(screen.getByText('במלאי')).toBeInTheDocument();
  });

  it('shows the plain price and no picker for a single size', () => {
    renderCard(tonic);
    expect(screen.queryByText(/החל מ־/)).not.toBeInTheDocument();
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
    expect(screen.getByRole('article')).toHaveTextContent('9.90');
  });

  it("switches to the picked size's image and links to it", () => {
    renderCard(cola);
    fireEvent.click(screen.getByRole('button', { name: '6×330 מ״ל' }));
    expect(
      screen.getByRole('img', { name: 'קולה 6×330 מ״ל' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'לעמוד המוצר: קולה' }),
    ).toHaveAttribute('href', '/products/cola?size=3');
  });

  // covers persistent-cart AC9, T13: the app passes the cart's button
  it('gives the cart button the shown size, also after another is picked', () => {
    const addToCart = vi.fn(cartSlot);
    renderCard(cola, addToCart);
    expect(
      screen.getByRole('button', { name: 'לסל: 1.5 ל׳' }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '6×330 מ״ל' }));
    expect(
      screen.getByRole('button', { name: 'לסל: 6×330 מ״ל' }),
    ).toBeInTheDocument();
  });

  it('has no cart button when none is given', () => {
    renderCard(tonic);
    expect(
      screen.queryByRole('button', { name: /לסל/ }),
    ).not.toBeInTheDocument();
  });

  it('marks an alcoholic product 18+', () => {
    renderCard({ ...cola, isAgeRestricted: true });
    expect(
      within(screen.getByRole('heading', { name: /קולה/ })).getByText('18+'),
    ).toBeInTheDocument();
  });

  it('leaves other products unmarked', () => {
    renderCard(cola);
    expect(screen.queryByText('18+')).not.toBeInTheDocument();
  });
});
