import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { cartBox } from '../../../../testing/cart-fixtures';
import { CartBoxCard, type CartBoxCardProps } from './cart-box-card';

// covers persistent-cart AC2, AC3, AC9, T14

const renderCard = (props: Partial<CartBoxCardProps> = {}) => {
  const onRemove = vi.fn();
  render(
    <MemoryRouter>
      <CartBoxCard
        box={cartBox()}
        onRemove={onRemove}
        busy={false}
        {...props}
      />
    </MemoryRouter>,
  );
  return onRemove;
};

const card = (name: string) => screen.getByRole('article', { name });

describe('CartBoxCard', () => {
  it('shows a ready-made box with its count, items and discounted price', () => {
    renderCard();
    const box = card('פרה־גיים');
    expect(box).toHaveTextContent('4 משתתפים');
    expect(
      within(box).getByRole('link', { name: 'מיקס מוקטיילים' }),
    ).toBeInTheDocument();
    expect(box).toHaveTextContent('כמות: 2');
    expect(box).toHaveTextContent('200.00');
    expect(box).toHaveTextContent('הנחת בוקס 10%');
    expect(box).toHaveTextContent('20.00');
    expect(box).toHaveTextContent('180.00');
  });

  // covers persistent-cart AC9 — review: the link opens the editor afresh;
  // replacing the cart box from there is a later step
  it('links to rebuilding a ready-made box in the editor, at its count', () => {
    renderCard();
    const link = screen.getByRole('link', {
      name: 'בנייה מחדש בעורך: פרה־גיים',
    });
    expect(link).toHaveTextContent('בנייה מחדש בעורך');
    expect(link).toHaveAttribute(
      'href',
      '/build-your-box?box=pre-game&participants=4',
    );
  });

  it('names a box built from scratch generically, without an edit link', () => {
    renderCard({ box: cartBox({ readyMade: null }) });
    expect(card('בוקס בהתאמה אישית')).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: /בנייה מחדש/ }),
    ).not.toBeInTheDocument();
  });

  it('removes the box', () => {
    const onRemove = renderCard();
    fireEvent.click(screen.getByRole('button', { name: 'הסרת פרה־גיים מהסל' }));
    expect(onRemove).toHaveBeenCalledOnce();
  });

  it("can't remove twice while a change is saving", () => {
    renderCard({ busy: true });
    expect(
      screen.getByRole('button', { name: 'הסרת פרה־גיים מהסל' }),
    ).toBeDisabled();
  });

  it('keeps the discount of a full box with an issue and says checkout waits for the fix', () => {
    renderCard({
      box: cartBox({
        issues: [
          { code: 'out-of-stock', variantId: 9 },
          { code: 'unavailable', variantId: null },
        ],
      }),
    });
    const box = card('פרה־גיים');
    // covers prominent errors: one warning per box, listing what to fix
    expect(
      within(box).getByRole('status', { name: 'יש בבוקס מה לסדר' }),
    ).toHaveTextContent('מיקס מוקטיילים: אזל מהמלאי');
    expect(box).toHaveTextContent('מיקס מוקטיילים: אזל מהמלאי');
    expect(box).toHaveTextContent('הבוקס הזה כבר לא זמין באתר');
    expect(box).toHaveTextContent(
      'עד שזה יסודר, אי אפשר לעבור עם הבוקס לתשלום.',
    );
    expect(box).not.toHaveTextContent('בלי הנחה');
    expect(box).toHaveTextContent('הנחת בוקס 10%');
    expect(box).toHaveTextContent('180.00');
  });
});
