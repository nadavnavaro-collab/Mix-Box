import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { cola, tonic } from '../../../../testing/catalog-fixtures';
import { SimilarProducts } from './similar-products';

describe('SimilarProducts', () => {
  it('shows compact cards that link to each product', () => {
    render(
      <MemoryRouter>
        <SimilarProducts products={[cola, tonic]} />
      </MemoryRouter>,
    );
    expect(
      screen.getByRole('heading', { name: 'מוצרים דומים' }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('article')).toHaveLength(2);
    expect(
      screen.getByRole('link', { name: 'לעמוד המוצר: טוניק' }),
    ).toHaveAttribute('href', '/products/tonic-water');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('renders nothing without similar products', () => {
    const { container } = render(<SimilarProducts products={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('gives each section its own heading id', () => {
    render(
      <MemoryRouter>
        <SimilarProducts products={[cola]} />
        <SimilarProducts products={[tonic]} />
      </MemoryRouter>,
    );
    const [first, second] = screen.getAllByRole('region', {
      name: 'מוצרים דומים',
    });
    expect(first).not.toHaveAttribute(
      'aria-labelledby',
      second.getAttribute('aria-labelledby'),
    );
  });
});
