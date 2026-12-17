import type { BoxItem } from '@mixbox/contracts';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { formatPrice } from '../../../../lib/format-price';
import { tonic, variant } from '../../../../testing/catalog-fixtures';
import { EditorLine, type EditorLineProps } from './editor-line';

/** The price as Testing Library reads it (its no-break space collapsed). */
const priceText = (agorot: number) => formatPrice(agorot).replace(/\s+/g, ' ');

const cola: BoxItem = {
  productId: 1,
  productUrlName: 'cola',
  productName: 'קולה',
  group: 'DRINKS',
  variant: variant({ id: 1, label: '1.5 ל׳', price: 890, inStock: 10 }),
  image: null,
  packages: 4,
  total: 3560,
  content: { amount: 6000, unit: 'ML' },
};

const soda: BoxItem = {
  ...cola,
  productId: 2,
  productUrlName: 'soda',
  productName: 'סודה',
  variant: variant({ id: 2, label: '1.5 ל׳', price: 590 }),
  packages: 1,
  total: 590,
};

const setup = (props: Partial<EditorLineProps> = {}) => {
  const handlers = {
    onPackages: vi.fn(),
    onSize: vi.fn(),
    onOption: vi.fn(),
    onReplace: vi.fn(),
    onRemove: vi.fn(),
  };
  render(
    <MemoryRouter>
      <EditorLine
        item={cola}
        sizes={[cola.variant]}
        options={[]}
        alternatives={[]}
        {...handlers}
        {...props}
      />
    </MemoryRouter>,
  );
  return handlers;
};

describe('EditorLine', () => {
  it('shows the item, its size, unit price and line total', () => {
    setup();
    expect(screen.getByText('קולה')).toBeInTheDocument();
    expect(document.body).toHaveTextContent('1.5 ל׳');
    expect(document.body).toHaveTextContent('8.90');
    expect(document.body).toHaveTextContent('ליחידה');
    expect(document.body).toHaveTextContent('35.60');
    expect(screen.getByLabelText('4 יחידות')).toHaveTextContent('4');
  });

  // covers PR #48 review: the editor renders the shared BoxItemRow
  it('is the box view’s row, with its controls beside it', () => {
    setup();
    expect(screen.getByRole('link', { name: 'קולה' })).toHaveAttribute(
      'href',
      '/products/cola?size=1',
    );
    expect(screen.getByText(priceText(3560))).toHaveClass('text-price');
    expect(screen.queryByText('כמות: 4')).not.toBeInTheDocument();
  });

  it('+ and − change the packages by one', () => {
    const { onPackages } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'להוסיף קולה 1.5 ל׳' }));
    fireEvent.click(screen.getByRole('button', { name: 'להוריד קולה 1.5 ל׳' }));
    expect(onPackages.mock.calls).toEqual([[5], [3]]);
  });

  it('− at one package is a removal', () => {
    const { onPackages, onRemove } = setup({ item: { ...cola, packages: 1 } });
    fireEvent.click(screen.getByRole('button', { name: 'להוריד קולה 1.5 ל׳' }));
    expect(onRemove).toHaveBeenCalledOnce();
    expect(onPackages).not.toHaveBeenCalled();
  });

  it('+ stops at the stock and says how many there are', () => {
    setup({ item: { ...cola, packages: 10 } });
    expect(
      screen.getByRole('button', { name: 'להוסיף קולה 1.5 ל׳' }),
    ).toBeDisabled();
    expect(screen.getByText('רק 10 יחידות זמינות')).toBeInTheDocument();
  });

  it('offers the other sizes, a sold-out one disabled', () => {
    const big = variant({ id: 3, label: '2 ל׳', price: 1090 });
    const can = variant({ id: 4, label: 'פחית', inStock: 0 });
    const { onSize } = setup({ sizes: [cola.variant, big, can] });
    fireEvent.click(screen.getByRole('button', { name: '2 ל׳' }));
    expect(onSize).toHaveBeenCalledWith(3);
    expect(
      screen.getByRole('button', { name: 'פחית — אזל מהמלאי' }),
    ).toBeDisabled();
  });

  it('shows no size choice for a product with one size', () => {
    setup();
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
  });

  it('switches to an offered option in one click', () => {
    const option = { productName: 'סודה', items: [soda], total: 590 };
    const { onOption } = setup({ options: [option] });
    expect(screen.getByText('או:')).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', {
        name: `להשלים את השאר עם סודה, ${formatPrice(590)}`,
      }),
    );
    expect(onOption).toHaveBeenCalledWith(option);
  });

  it('replace opens the alternatives and picks one', () => {
    const { onReplace } = setup({ alternatives: [tonic] });
    const toggle = screen.getByRole('button', { name: 'החלפת קולה' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggle);
    expect(screen.getByText('להחליף את קולה ב:')).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: 'להחליף בטוניק 1.5 ל׳' }),
    );
    expect(onReplace).toHaveBeenCalledWith(5);
    expect(screen.queryByText('להחליף את קולה ב:')).not.toBeInTheDocument();
  });

  it('says when there is nothing to replace with', () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: 'החלפת קולה' }));
    expect(
      screen.getByText('אין כרגע מוצר חלופי זמין מאותה קטגוריה.'),
    ).toBeInTheDocument();
  });

  it('remove asks the editor to remove the line', () => {
    const { onRemove } = setup();
    fireEvent.click(
      screen.getByRole('button', { name: 'להסיר את קולה מהבוקס' }),
    );
    expect(onRemove).toHaveBeenCalledOnce();
  });
});
