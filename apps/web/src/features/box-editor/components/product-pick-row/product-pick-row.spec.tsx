import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { cola } from '../../../../testing/catalog-fixtures';
import { ProductPickRow } from './product-pick-row';

describe('ProductPickRow', () => {
  it('shows the default size, its price and its picture, and picks it', () => {
    const onPick = vi.fn();
    render(
      <ProductPickRow
        product={cola}
        actionLabel="הוספה"
        actionName={(name, size) => `להוסיף ${name} ${size}`}
        onPick={onPick}
      />,
    );
    expect(screen.getByText('קולה · 1.5 ל׳')).toBeInTheDocument();
    expect(document.body).toHaveTextContent('8.90');
    expect(screen.getByRole('img', { name: 'קולה' })).toHaveAttribute(
      'src',
      '/products/cola.jpg',
    );
    fireEvent.click(screen.getByRole('button', { name: 'להוסיף קולה 1.5 ל׳' }));
    expect(onPick).toHaveBeenCalledWith(1);
  });

  it("shows the size's own picture when it has one", () => {
    render(
      <ProductPickRow
        product={{ ...cola, defaultVariantId: 3 }}
        actionLabel="הוספה"
        actionName={(name) => name}
        onPick={vi.fn()}
      />,
    );
    expect(screen.getByRole('img')).toHaveAttribute(
      'src',
      '/products/cola-six.jpg',
    );
  });
});
