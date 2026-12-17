import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { colaDetail } from '../../../../testing/catalog-fixtures';
import { VariantThumbnails } from './variant-thumbnails';

const renderThumbnails = (onSelect = vi.fn()) => {
  render(
    <VariantThumbnails
      variants={colaDetail.variants}
      selectedId={1}
      onSelect={onSelect}
      name={colaDetail.name}
      product={colaDetail}
    />,
  );
  return onSelect;
};

describe('VariantThumbnails', () => {
  it('marks the selected size and disables a sold-out one, like the size chips', () => {
    renderThumbnails();
    expect(
      screen.getByRole('button', { name: 'תמונה: 1.5 ל׳' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'תמונה: 2 ל׳' })).toBeDisabled();
  });

  it("shows a size's own image, else the product's", () => {
    renderThumbnails();
    expect(
      screen.getByRole('img', { name: 'קולה 6×330 מ״ל' }),
    ).toBeInTheDocument();
    // 1.5 ל׳ has no photo of its own, so it shows the product image
    expect(
      within(screen.getByRole('button', { name: 'תמונה: 1.5 ל׳' })).getByRole(
        'img',
      ),
    ).toHaveAttribute('src', '/products/cola.jpg');
  });

  it('reports the picked size', () => {
    const onSelect = renderThumbnails();
    fireEvent.click(screen.getByRole('button', { name: 'תמונה: 6×330 מ״ל' }));
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: 3 }));
  });
});
