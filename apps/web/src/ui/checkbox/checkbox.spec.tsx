import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Checkbox } from './checkbox';

describe('Checkbox', () => {
  it('toggles through its label and leaves the state to the caller', () => {
    const onChange = vi.fn();
    render(
      <Checkbox label="רק מוצרים במלאי" checked={false} onChange={onChange} />,
    );
    fireEvent.click(screen.getByText('רק מוצרים במלאי'));
    expect(onChange).toHaveBeenCalledWith(true);
    expect(
      screen.getByRole('checkbox', { name: 'רק מוצרים במלאי' }),
    ).not.toBeChecked();
  });

  it('shows the checked state and passes input props through', () => {
    render(
      <Checkbox
        label="במלאי"
        checked
        onChange={vi.fn()}
        disabled
        name="stock"
      />,
    );
    const box = screen.getByRole('checkbox', { name: 'במלאי' });
    expect(box).toBeChecked();
    expect(box).toBeDisabled();
    expect(box).toHaveAttribute('name', 'stock');
  });
});
