import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PriceRow } from './price-row';

// covers checkout-order-history AC10, AC11, T7: the delivery row reads "חינם" at 0

describe('PriceRow', () => {
  it('shows the amount as a price beside its label', () => {
    render(<PriceRow label="מחיר רגיל" amount={24980} />);
    expect(screen.getByText('מחיר רגיל')).toBeInTheDocument();
    expect(screen.getByText(/249\.80/)).toBeInTheDocument();
  });

  it('reads a discount as a minus', () => {
    render(<PriceRow label="הנחה" amount={2000} tone="discount" />);
    expect(screen.getByText(/−.*20\.00/)).toBeInTheDocument();
  });

  it('shows the free text instead of 0', () => {
    render(<PriceRow label="משלוח" amount={0} freeText="חינם" />);
    expect(screen.getByText('חינם')).toBeInTheDocument();
    expect(screen.queryByText(/0\.00/)).not.toBeInTheDocument();
  });

  it('shows a price above 0 even with a free text', () => {
    render(<PriceRow label="משלוח" amount={3000} freeText="חינם" />);
    expect(screen.getByText(/30\.00/)).toBeInTheDocument();
    expect(screen.queryByText('חינם')).not.toBeInTheDocument();
  });
});
