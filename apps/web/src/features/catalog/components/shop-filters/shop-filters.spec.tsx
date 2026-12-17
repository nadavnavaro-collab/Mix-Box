import type { ProductListQuery } from '@mixbox/contracts';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { categories } from '../../../../testing/catalog-fixtures';
import { SEARCH_DELAY_MS, type ShopFilterActions } from '../../hooks';
import { ShopFilters } from './shop-filters';

const makeActions = (): ShopFilterActions => ({
  setCategory: vi.fn(),
  setSearch: vi.fn(),
  setInStock: vi.fn(),
  setSort: vi.fn(),
  clearFilters: vi.fn(),
});

const renderFilters = (query: ProductListQuery = {}) => {
  const actions = makeActions();
  render(
    <ShopFilters categories={categories} query={query} actions={actions} />,
  );
  return actions;
};

describe('ShopFilters', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('names each category with its count, and "הכול" with the total', () => {
    renderFilters();
    expect(
      screen.getByRole('navigation', { name: 'קטגוריה' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'הכול, 19 מוצרים' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'נשנושים, 7 מוצרים' }),
    ).toBeInTheDocument();
  });

  it('shows the choices from the query', () => {
    renderFilters({
      filters: { category: 'snacks', inStock: true },
      search: 'קולה',
      sort: 'name',
    });
    expect(screen.getByRole('searchbox', { name: 'חיפוש' })).toHaveValue(
      'קולה',
    );
    expect(
      screen.getByRole('button', { name: 'נשנושים, 7 מוצרים' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(
      screen.getByRole('checkbox', { name: 'רק מוצרים במלאי' }),
    ).toBeChecked();
    expect(screen.getByRole('combobox', { name: 'מיון' })).toHaveValue('name');
  });

  it('searches once typing stops', () => {
    const actions = renderFilters();
    fireEvent.change(screen.getByRole('searchbox'), {
      target: { value: 'קולה ' },
    });
    act(() => vi.advanceTimersByTime(SEARCH_DELAY_MS));
    expect(actions.setSearch).toHaveBeenCalledWith('קולה');
  });

  it('reports a category, the in-stock box and a sort', () => {
    const actions = renderFilters();
    fireEvent.click(screen.getByRole('button', { name: 'נשנושים, 7 מוצרים' }));
    expect(actions.setCategory).toHaveBeenCalledWith('snacks');
    fireEvent.click(screen.getByRole('checkbox', { name: 'רק מוצרים במלאי' }));
    expect(actions.setInStock).toHaveBeenCalledWith(true);
    fireEvent.change(screen.getByRole('combobox', { name: 'מיון' }), {
      target: { value: 'priceDesc' },
    });
    expect(actions.setSort).toHaveBeenCalledWith('priceDesc');
  });

  it('offers the catalog order and the three sorts; the first means no sort', () => {
    const actions = renderFilters({ sort: 'name' });
    expect(
      screen.getAllByRole('option').map((option) => option.textContent),
    ).toEqual([
      'לפי קטגוריה',
      'מחיר: מהנמוך לגבוה',
      'מחיר: מהגבוה לנמוך',
      'לפי שם',
    ]);
    fireEvent.change(screen.getByRole('combobox', { name: 'מיון' }), {
      target: { value: '' },
    });
    expect(actions.setSort).toHaveBeenCalledWith(undefined);
  });
});
