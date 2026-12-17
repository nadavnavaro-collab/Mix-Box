import type { BoxPricing } from '@mixbox/contracts';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { formatPrice } from '../../lib/format-price';
import { BoxSummary } from './box-summary';

/** The price as Testing Library reads it (its no-break space collapsed). */
const priceText = (agorot: number) => formatPrice(agorot).replace(/\s+/g, ' ');

const fullBox: BoxPricing = {
  percent: 12,
  discount: 3198,
  finalPrice: 23452,
  floorApplies: false,
  next: { percent: 15, add: 3350 },
};

const notFullBox: BoxPricing = {
  percent: 0,
  discount: 0,
  finalPrice: 26650,
  floorApplies: false,
  next: null,
};

const summary = () =>
  screen.getByRole('complementary', { name: 'סיכום הבוקס' });

/** The price shown on the row whose label is `label`. */
const rowPrice = (label: string) => {
  const row = within(summary()).getByText(label).parentElement;
  if (!row) throw new Error(`no row for ${label}`);
  return row;
};

// covers PR #48 review: prices through PriceTag, not formatted by hand
describe('BoxSummary', () => {
  it('shows the regular total as the store’s price tag', () => {
    render(<BoxSummary regularTotal={26650} price={fullBox} />);
    expect(summary()).toHaveTextContent('מחיר רגיל');
    expect(screen.getByText(priceText(26650))).toHaveClass(
      'text-price',
      'font-extrabold',
    );
  });

  // covers PR #48 review (comment 4730880284): the box discount from BoxDetail.price
  it('shows the box discount and the final price for a full box', () => {
    render(<BoxSummary regularTotal={26650} price={fullBox} />);
    expect(rowPrice('מחיר רגיל')).toHaveTextContent(priceText(26650));
    expect(rowPrice('הנחת בוקס 12%')).toHaveTextContent(`−${priceText(3198)}`);
    expect(rowPrice('מחיר סופי')).toHaveTextContent(priceText(23452));
    expect(screen.getByText(priceText(23452))).toHaveClass('text-headline');
  });

  it('shows the regular price only when the box is not full', () => {
    render(<BoxSummary regularTotal={26650} price={notFullBox} />);
    expect(rowPrice('מחיר רגיל')).toHaveTextContent(priceText(26650));
    expect(within(summary()).queryByText(/הנחת בוקס/)).not.toBeInTheDocument();
    expect(within(summary()).queryByText('מחיר סופי')).not.toBeInTheDocument();
  });

  it('no longer promises a discount coming later', () => {
    render(<BoxSummary regularTotal={26650} price={fullBox} />);
    expect(summary()).not.toHaveTextContent('בהמשך');
  });
});
