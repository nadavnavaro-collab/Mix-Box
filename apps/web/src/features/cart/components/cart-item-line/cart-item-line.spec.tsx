import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { hiddenLine, looseCola } from '../../../../testing/cart-fixtures';
import { CartItemLine, type CartItemLineProps } from './cart-item-line';

// covers persistent-cart AC2, AC3, AC9, T14

const renderLine = (props: Partial<CartItemLineProps> = {}) => {
  const onQuantity = vi.fn();
  const onRemove = vi.fn();
  render(
    <MemoryRouter>
      <CartItemLine
        item={looseCola()}
        busy={false}
        onQuantity={onQuantity}
        onRemove={onRemove}
        {...props}
      />
    </MemoryRouter>,
  );
  return { onQuantity, onRemove };
};

describe('CartItemLine', () => {
  it('shows the product, size, unit price and line total', () => {
    renderLine();
    const line = screen.getByRole('listitem');
    expect(screen.getByRole('link', { name: 'קולה' })).toHaveAttribute(
      'href',
      '/products/cola?size=3',
    );
    expect(line).toHaveTextContent('6×330 מ״ל');
    expect(line).toHaveTextContent('24.90');
    expect(line).toHaveTextContent('49.80');
  });

  it('changes the quantity with the stepper', () => {
    const { onQuantity } = renderLine();
    fireEvent.click(
      screen.getByRole('button', { name: 'להוסיף קולה 6×330 מ״ל' }),
    );
    expect(onQuantity).toHaveBeenCalledWith(3);
  });

  it('caps the stepper at what the line may grow to', () => {
    renderLine({ item: looseCola({ quantity: 5, maxQuantity: 5 }) });
    expect(
      screen.getByRole('button', { name: 'להוסיף קולה 6×330 מ״ל' }),
    ).toBeDisabled();
  });

  it('removes with the button, and with − at one', () => {
    const { onRemove } = renderLine({ item: looseCola({ quantity: 1 }) });
    fireEvent.click(
      screen.getByRole('button', { name: 'הסרת קולה 6×330 מ״ל מהסל' }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'להוריד קולה 6×330 מ״ל' }),
    );
    expect(onRemove).toHaveBeenCalledTimes(2);
  });

  it('shows its issue as a notice', () => {
    renderLine({
      item: looseCola({ issue: { code: 'low-stock', available: 2 } }),
    });
    expect(screen.getByRole('listitem')).toHaveTextContent('נשארו רק 2 במלאי');
  });

  // covers prominent errors: a line issue is a warning that says what to do
  it.each([
    [
      { code: 'low-stock', available: 2 },
      'נשארו רק 2 במלאי',
      'הקטינו את הכמות כדי להמשיך.',
    ],
    [{ code: 'out-of-stock' }, 'אזל מהמלאי', 'הסירו אותו מהסל כדי להמשיך.'],
    [
      { code: 'unavailable' },
      'המוצר כבר לא נמכר',
      'הסירו אותו מהסל כדי להמשיך.',
    ],
  ] as const)('warns about %o and says what to do', (issue, title, text) => {
    renderLine({ item: looseCola({ issue }) });
    expect(screen.getByRole('status', { name: title })).toHaveTextContent(text);
  });

  // covers persistent-cart AC3, AC9 — review: the issue is the line's one stock message
  it("doesn't add the stepper's stock hint to a line with an issue", () => {
    renderLine({
      item: looseCola({
        quantity: 4,
        maxQuantity: 2,
        issue: { code: 'low-stock', available: 2 },
      }),
    });
    expect(screen.queryByText(/זמינות|זמינה/)).not.toBeInTheDocument();
  });

  it('steps a line above its stock down to the stock', () => {
    const { onQuantity } = renderLine({
      item: looseCola({
        quantity: 4,
        maxQuantity: 2,
        issue: { code: 'low-stock', available: 2 },
      }),
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'להוריד קולה 6×330 מ״ל' }),
    );
    expect(onQuantity).toHaveBeenCalledWith(2);
  });

  it('disables its controls while a change is saving', () => {
    renderLine({ busy: true });
    expect(
      screen.getByRole('button', { name: 'הסרת קולה 6×330 מ״ל מהסל' }),
    ).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'להוסיף קולה 6×330 מ״ל' }),
    ).toBeDisabled();
  });

  it('shows only the 18+ notice and a remove for a line hidden from this viewer', () => {
    const { onRemove } = renderLine({ item: hiddenLine });
    const line = screen.getByRole('listitem');
    expect(line).toHaveTextContent('דורש אישור גיל 18+');
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', {
        name: 'הסרת המוצר שדורש אישור גיל מהסל',
      }),
    );
    expect(onRemove).toHaveBeenCalledOnce();
  });
});
