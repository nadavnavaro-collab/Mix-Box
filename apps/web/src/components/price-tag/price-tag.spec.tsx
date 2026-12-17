import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PriceTag } from './price-tag';

describe('PriceTag', () => {
  it('prefixes "החל מ־" for a from-price', () => {
    render(<PriceTag amount={890} from />);
    expect(screen.getByText(/החל מ־/)).toBeInTheDocument();
    expect(document.body).toHaveTextContent('8.90');
  });

  it('shows the plain price otherwise', () => {
    render(<PriceTag amount={990} />);
    expect(screen.queryByText(/החל מ־/)).not.toBeInTheDocument();
    expect(document.body).toHaveTextContent('9.90');
  });
});
