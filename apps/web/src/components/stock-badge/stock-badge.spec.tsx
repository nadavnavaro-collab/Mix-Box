import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { StockBadge } from './stock-badge';

describe('StockBadge', () => {
  it('shows in stock and sold out', () => {
    const { rerender } = render(<StockBadge variant={{ inStock: 4 }} />);
    expect(screen.getByText('במלאי')).toBeInTheDocument();
    rerender(<StockBadge variant={{ inStock: 0 }} />);
    expect(screen.getByText('אזל מהמלאי')).toBeInTheDocument();
  });
});
