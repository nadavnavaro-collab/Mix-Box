import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { cola } from '../../testing/catalog-fixtures';
import { VariantSelector } from './variant-selector';

describe('VariantSelector', () => {
  const setup = (selectedId = 1) => {
    const onSelect = vi.fn();
    render(
      <VariantSelector
        variants={cola.variants}
        selectedId={selectedId}
        onSelect={onSelect}
        label="בחירת גודל: קולה"
      />,
    );
    return onSelect;
  };

  it('marks the selected size as pressed', () => {
    setup(1);
    expect(screen.getByRole('button', { name: '1.5 ל׳' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: '6×330 מ״ל' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('selects an available size', () => {
    const onSelect = setup();
    fireEvent.click(screen.getByRole('button', { name: '6×330 מ״ל' }));
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: 3 }));
  });

  it('shows a sold-out size disabled', () => {
    const onSelect = setup();
    const soldOut = screen.getByRole('button', { name: '2 ל׳ — אזל מהמלאי' });
    expect(soldOut).toBeDisabled();
    fireEvent.click(soldOut);
    expect(onSelect).not.toHaveBeenCalled();
  });
});
