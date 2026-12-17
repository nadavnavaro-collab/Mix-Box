import type { ProductSummary } from '@mixbox/contracts';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { cola, tonic } from '../../testing/catalog-fixtures';
import { CompactProductCard } from './compact-product-card';

const renderCard = (product: ProductSummary) =>
  render(
    <MemoryRouter>
      <CompactProductCard product={product} />
    </MemoryRouter>,
  );

describe('CompactProductCard', () => {
  it('shows the image, name and "החל מ־" price, linking to the product', () => {
    renderCard(cola);
    expect(screen.getByRole('heading', { name: 'קולה' })).toBeInTheDocument();
    expect(screen.getByText(/החל מ־/)).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'לעמוד המוצר: קולה' }),
    ).toHaveAttribute('href', '/products/cola');
  });

  it('has no size picker, stock badge or cart button', () => {
    renderCard(cola);
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByText('במלאי')).not.toBeInTheDocument();
  });

  it('shows the plain price for a single size', () => {
    renderCard(tonic);
    expect(screen.queryByText(/החל מ־/)).not.toBeInTheDocument();
    expect(screen.getByRole('article')).toHaveTextContent('9.90');
  });

  it('tags an 18+ product', () => {
    renderCard({ ...tonic, isAgeRestricted: true });
    expect(screen.getByText('18+')).toBeInTheDocument();
  });
});
