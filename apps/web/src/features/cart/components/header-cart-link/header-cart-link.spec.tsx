import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { HeaderCartLink } from './header-cart-link';

// covers persistent-cart AC9, T14

const renderLink = (count?: number) =>
  render(
    <MemoryRouter>
      <HeaderCartLink count={count} />
    </MemoryRouter>,
  );

describe('HeaderCartLink', () => {
  it('links to the cart with the item count in its name', () => {
    renderLink(3);
    const link = screen.getByRole('link', { name: 'סל הקניות · 3 פריטים' });
    expect(link).toHaveAttribute('href', '/cart');
    expect(link).toHaveTextContent('3');
  });

  it('says "one item" for one', () => {
    renderLink(1);
    expect(
      screen.getByRole('link', { name: 'סל הקניות · פריט אחד' }),
    ).toBeInTheDocument();
  });

  it('shows no number while the cart loads', () => {
    renderLink(undefined);
    const link = screen.getByRole('link', { name: 'סל הקניות' });
    expect(link).not.toHaveTextContent(/\d/);
  });
});
