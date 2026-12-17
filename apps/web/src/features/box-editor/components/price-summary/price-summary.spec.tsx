import type { BoxQuote } from '@mixbox/contracts';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PriceSummary } from './price-summary';

const quote = (fields: Partial<BoxQuote> = {}): BoxQuote => ({
  lines: [],
  groups: ['DRINKS', 'SNACKS', 'GAMES', 'ESSENTIALS'],
  full: true,
  regularTotal: 44140,
  price: {
    percent: 12,
    discount: 5297,
    finalPrice: 38843,
    floorApplies: false,
    next: { percent: 15, add: 5860 },
  },
  ...fields,
});

describe('PriceSummary', () => {
  it('shows regular, discount, final and what the next tier needs', () => {
    render(<PriceSummary quote={quote()} updating={false} failed={false} />);
    const summary = screen.getByRole('complementary', { name: 'סיכום הבוקס' });
    expect(summary).toHaveTextContent('441.40');
    expect(summary).toHaveTextContent('הנחת בוקס 12%');
    expect(summary).toHaveTextContent('52.97');
    expect(summary).toHaveTextContent('388.43');
    expect(summary).toHaveTextContent('עוד');
    expect(summary).toHaveTextContent('58.60');
    expect(summary).toHaveTextContent('ל־15% הנחה');
  });

  it('explains why a box that is not full has no discount', () => {
    render(
      <PriceSummary
        quote={quote({
          full: false,
          price: {
            percent: 0,
            discount: 0,
            finalPrice: 44140,
            floorApplies: false,
            next: null,
          },
        })}
        updating={false}
        failed={false}
      />,
    );
    expect(screen.queryByText(/הנחת בוקס/)).not.toBeInTheDocument();
    expect(screen.getByText(/הבוקס לא מלא/)).toBeInTheDocument();
  });

  it('marks a price that is updating, and keeps the last one when a newer fails', () => {
    const { rerender } = render(
      <PriceSummary quote={quote()} updating failed={false} />,
    );
    expect(screen.getByRole('status')).toHaveTextContent('מעדכנים את המחיר…');
    rerender(<PriceSummary quote={quote()} updating={false} failed />);
    expect(
      screen.getByRole('alert', { name: 'לא הצלחנו לעדכן את המחיר' }),
    ).toHaveTextContent('מוצג המחיר האחרון.');
    expect(
      screen.getByRole('complementary', { name: 'סיכום הבוקס' }),
    ).toHaveTextContent('388.43');
  });

  it('says so for an empty box', () => {
    render(<PriceSummary updating={false} failed={false} />);
    expect(screen.getByText('הבוקס ריק.')).toBeInTheDocument();
  });

  // covers shared-box-editor AC7: a first quote that fails is not an empty box
  it('says the price failed, not that the box is empty, when there is no earlier price', () => {
    render(<PriceSummary updating={false} failed />);
    expect(
      screen.getByRole('alert', { name: 'לא הצלחנו לחשב את המחיר' }),
    ).toHaveTextContent('שנו משהו בבוקס או רעננו את הדף כדי לנסות שוב.');
    expect(screen.queryByText('הבוקס ריק.')).not.toBeInTheDocument();
    expect(screen.queryByText(/מוצג המחיר האחרון/)).not.toBeInTheDocument();
  });

  // covers persistent-cart AC9, T13
  it('shows the cart button it is given', () => {
    render(
      <PriceSummary
        quote={quote()}
        updating={false}
        failed={false}
        cartAction={<button type="button">לסל</button>}
      />,
    );
    expect(
      within(
        screen.getByRole('complementary', { name: 'סיכום הבוקס' }),
      ).getByRole('button', { name: 'לסל' }),
    ).toBeInTheDocument();
  });
});
