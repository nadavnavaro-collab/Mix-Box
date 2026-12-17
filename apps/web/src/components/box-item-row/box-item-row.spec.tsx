import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { formatPrice } from '../../lib/format-price';
import { boxItem } from '../../testing/box-fixtures';
import { variant } from '../../testing/catalog-fixtures';
import { BoxItemRow } from './box-item-row';

/** The price as Testing Library reads it (its no-break space collapsed). */
const priceText = (agorot: number) => formatPrice(agorot).replace(/\s+/g, ' ');

// covers PR #48 review: one row for a box item, in the box view and the editor
const cola = boxItem({
  productName: 'קולה',
  variant: variant({ id: 1, label: '1.5 ל׳', price: 890 }),
  packages: 4,
  total: 3560,
});

const renderRow = (children?: React.ReactNode) =>
  render(
    <MemoryRouter>
      <BoxItemRow item={cola} group="DRINKS">
        {children}
      </BoxItemRow>
    </MemoryRouter>,
  );

describe('BoxItemRow', () => {
  it('links the product in the size that is in the box', () => {
    renderRow();
    expect(screen.getByRole('link', { name: 'קולה' })).toHaveAttribute(
      'href',
      '/products/cola?size=1',
    );
  });

  it('shows the size with its unit price', () => {
    renderRow();
    expect(document.body).toHaveTextContent(
      `1.5 ל׳ · ${priceText(890)} ליחידה`,
    );
  });

  it('shows the line total as the store’s price tag', () => {
    renderRow();
    expect(screen.getByText(priceText(3560))).toHaveClass(
      'text-price',
      'font-extrabold',
    );
  });

  it('shows how many, when no controls are given', () => {
    renderRow();
    expect(screen.getByText('כמות: 4')).toBeInTheDocument();
  });

  it('puts the caller’s controls in place of the quantity', () => {
    renderRow(<button type="button">שליטה</button>);
    expect(screen.getByRole('button', { name: 'שליטה' })).toBeInTheDocument();
    expect(screen.queryByText('כמות: 4')).not.toBeInTheDocument();
  });
});
