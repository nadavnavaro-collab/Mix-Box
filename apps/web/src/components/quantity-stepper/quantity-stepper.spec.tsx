import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { QuantityStepper } from './quantity-stepper';

const setup = (value: number, max = 10) => {
  const onChange = vi.fn();
  const onRemove = vi.fn();
  render(
    <QuantityStepper
      value={value}
      max={max}
      onChange={onChange}
      onRemove={onRemove}
      name="קולה"
    />,
  );
  return { onChange, onRemove };
};

describe('QuantityStepper', () => {
  it('+ and − change the quantity by one', () => {
    const { onChange } = setup(4);
    expect(screen.getByLabelText('4 יחידות')).toHaveTextContent('4');
    fireEvent.click(screen.getByRole('button', { name: 'להוסיף קולה' }));
    fireEvent.click(screen.getByRole('button', { name: 'להוריד קולה' }));
    expect(onChange.mock.calls).toEqual([[5], [3]]);
  });

  // covers PR #48 review: the shared Stepper's accessibility model
  it('announces the quantity politely', () => {
    setup(4);
    expect(screen.getByRole('status')).toHaveTextContent('4');
    expect(screen.getByRole('status')).toHaveAttribute('aria-live', 'polite');
  });

  it('− at one asks the caller to remove', () => {
    const { onChange, onRemove } = setup(1);
    fireEvent.click(screen.getByRole('button', { name: 'להוריד קולה' }));
    expect(onRemove).toHaveBeenCalledOnce();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('+ stops at the stock and says how many there are', () => {
    setup(2, 2);
    expect(screen.getByRole('button', { name: 'להוסיף קולה' })).toBeDisabled();
    expect(screen.getByText('רק 2 יחידות זמינות')).toBeInTheDocument();
  });

  it('says nothing about stock below it', () => {
    setup(1, 5);
    expect(screen.queryByText(/זמינות|זמינה/)).not.toBeInTheDocument();
  });

  // covers persistent-cart AC9, T14: the cart holds the line while a change saves
  it('can be disabled, showing the quantity without changing it', () => {
    render(
      <QuantityStepper
        value={2}
        max={5}
        onChange={() => undefined}
        onRemove={() => undefined}
        name="קולה"
        disabled
      />,
    );
    expect(screen.getByRole('button', { name: 'להוסיף קולה' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'להוריד קולה' })).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent('2');
  });

  // covers persistent-cart AC3, AC9 — review: a line above its stock couldn't step down (409)
  it('− above the stock comes down to the stock in one step', () => {
    const { onChange, onRemove } = setup(6, 3);
    fireEvent.click(screen.getByRole('button', { name: 'להוריד קולה' }));
    expect(onChange).toHaveBeenCalledWith(3);
    expect(onRemove).not.toHaveBeenCalled();
  });

  it('− on a line with nothing left in stock asks the caller to remove', () => {
    const { onChange, onRemove } = setup(2, 0);
    fireEvent.click(screen.getByRole('button', { name: 'להוריד קולה' }));
    expect(onRemove).toHaveBeenCalledOnce();
    expect(onChange).not.toHaveBeenCalled();
  });

  // covers persistent-cart AC3, AC9 — review: one stock message, not two
  it('can leave the stock hint to the caller', () => {
    render(
      <QuantityStepper
        value={2}
        max={2}
        onChange={() => undefined}
        onRemove={() => undefined}
        name="קולה"
        stockHint={false}
      />,
    );
    expect(screen.queryByText(/זמינות|זמינה/)).not.toBeInTheDocument();
  });
});
