import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { preGameFor } from '../../testing/box-fixtures';
import { BoxContents } from './box-contents';

const renderBox = (busy = false) =>
  render(
    <MemoryRouter>
      <BoxContents box={preGameFor(7)} busy={busy} />
    </MemoryRouter>,
  );

describe('BoxContents', () => {
  it('heads the box with its title and count', () => {
    renderBox();
    expect(
      screen.getByRole('heading', { name: 'פרה־גיים · 7 משתתפים' }),
    ).toBeInTheDocument();
  });

  it('lists items under their group, with size, quantity and price', () => {
    renderBox();
    const drinks = screen.getByRole('region', { name: 'שתייה' });
    const cola = within(drinks).getByRole('link', { name: 'קולה' });
    expect(cola).toHaveAttribute('href', '/products/cola?size=1');
    expect(drinks).toHaveTextContent('1.5 ל׳ ·');
    expect(drinks).toHaveTextContent('ליחידה');
    expect(drinks).toHaveTextContent('כמות: 4');
    expect(drinks).toHaveTextContent('35.60');
    expect(
      within(screen.getByRole('region', { name: 'נשנושים' })).getByText('במבה'),
    ).toBeInTheDocument();
  });

  it('says why a line changed, and when a group is empty', () => {
    renderBox();
    expect(
      screen.getByText(
        'מיקס מוקטיילים במקום וודקה, כי לא הצהרתם שאתם בני 18 ומעלה.',
      ),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole('region', { name: 'משחקים' })).getByText(
        'אין כרגע פריטים בקבוצה הזו.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'שימו לב' })).toHaveTextContent(
      'קשיות קוקטייל אזל מהמלאי.',
    );
  });

  it('shows the regular total in the summary', () => {
    renderBox();
    expect(
      screen.getByRole('complementary', { name: 'סיכום הבוקס' }),
    ).toHaveTextContent('266.50');
  });

  // covers PR #48 review (comment 4730880284): the summary gets the box's price
  it('passes the box discount to the summary', () => {
    render(
      <MemoryRouter>
        <BoxContents
          box={{
            ...preGameFor(7),
            price: {
              percent: 10,
              discount: 2665,
              finalPrice: 23985,
              floorApplies: false,
              next: null,
            },
          }}
        />
      </MemoryRouter>,
    );
    const summary = screen.getByRole('complementary', { name: 'סיכום הבוקס' });
    expect(summary).toHaveTextContent('הנחת בוקס 10%');
    expect(summary).toHaveTextContent('239.85');
  });

  it('marks itself busy while a new count loads', () => {
    renderBox(true);
    expect(
      screen.getByRole('region', { name: 'פרה־גיים · 7 משתתפים' }),
    ).toHaveAttribute('aria-busy', 'true');
  });
});
