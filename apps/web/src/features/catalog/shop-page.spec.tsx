import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { categories, cola, tonic } from '../../testing/catalog-fixtures';
import type { ShopFilterActions } from './hooks';
import { ShopPage, type ShopPageProps } from './shop-page';

const makeActions = (): ShopFilterActions => ({
  setCategory: vi.fn(),
  setSearch: vi.fn(),
  setInStock: vi.fn(),
  setSort: vi.fn(),
  clearFilters: vi.fn(),
});

const renderShop = (props: Partial<ShopPageProps> = {}) =>
  render(
    <MemoryRouter>
      <ShopPage
        categories={categories}
        query={{}}
        actions={makeActions()}
        results={{ status: 'ready', products: [cola, tonic], total: 2 }}
        onRetry={vi.fn()}
        {...props}
      />
    </MemoryRouter>,
  );

describe('ShopPage', () => {
  it('shows a card per product and the total', () => {
    renderShop();
    expect(screen.getAllByRole('article')).toHaveLength(2);
    expect(screen.getByText('2 מוצרים')).toBeInTheDocument();
  });

  // covers persistent-cart AC9, T13: the app's cart button reaches every card
  it("puts the cart button on every card, with the card's size", () => {
    renderShop({
      addToCart: (variant) => (
        <button type="button">{`לסל: ${variant.id}`}</button>
      ),
    });
    expect(screen.getByRole('button', { name: 'לסל: 1' })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: `לסל: ${tonic.defaultVariantId}` }),
    ).toBeInTheDocument();
  });

  it('says "מוצר אחד" for a single product', () => {
    renderShop({ results: { status: 'ready', products: [cola], total: 1 } });
    expect(screen.getByText('מוצר אחד')).toBeInTheDocument();
  });

  it('names the search in the results line', () => {
    renderShop({
      results: { status: 'ready', products: [cola], total: 1, search: 'קולה' },
    });
    expect(screen.getByText('מוצר אחד עבור "קולה"')).toBeInTheDocument();
  });

  it('marks the selected category and reports a new pick', () => {
    const actions = makeActions();
    renderShop({ query: { filters: { category: 'snacks' } }, actions });
    expect(
      screen.getByRole('button', { name: 'נשנושים, 7 מוצרים' }),
    ).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'הכול, 19 מוצרים' }));
    expect(actions.setCategory).toHaveBeenCalledWith(undefined);
  });

  it('marks the results busy while the next query loads', () => {
    renderShop({ isUpdating: true });
    expect(screen.getByRole('region', { name: 'מוצרים' })).toHaveAttribute(
      'aria-busy',
      'true',
    );
  });

  it('shows the loading state', () => {
    renderShop({ results: { status: 'loading' } });
    expect(screen.getByRole('status')).toHaveTextContent('טוענים מוצרים…');
  });

  it('shows the empty state', () => {
    renderShop({ results: { status: 'empty' } });
    expect(
      screen.getByRole('heading', { name: 'אין כאן מוצרים כרגע' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'ניקוי הסינון' }),
    ).not.toBeInTheDocument();
  });

  it('announces "no matches" in the live result line', () => {
    renderShop({ results: { status: 'no-matches' } });
    expect(
      screen
        .getAllByText('לא מצאנו מוצרים שמתאימים')
        .some((el) => el.getAttribute('aria-live') === 'polite'),
    ).toBe(true);
  });

  it('shows "הכול" without a count while the categories load', () => {
    renderShop({ categories: undefined });
    expect(screen.getByRole('button', { name: 'הכול' })).toHaveTextContent(
      /^הכול$/,
    );
  });

  it('offers to clear the filters when nothing matches', () => {
    const actions = makeActions();
    renderShop({ results: { status: 'no-matches' }, actions });
    expect(
      screen.getByRole('heading', { name: 'לא מצאנו מוצרים שמתאימים' }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'ניקוי הסינון' }));
    expect(actions.clearFilters).toHaveBeenCalled();
  });

  it('shows the error state with a retry', () => {
    const onRetry = vi.fn();
    renderShop({ results: { status: 'error' }, onRetry });
    expect(screen.getByRole('alert')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'לנסות שוב' }));
    expect(onRetry).toHaveBeenCalled();
  });
});
