import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { HeaderAccount, type HeaderAccountProps } from './header-account';

// covers auth-age-gate AC9, T10

const renderAccount = (account: HeaderAccountProps['account']) =>
  render(
    <MemoryRouter>
      <HeaderAccount account={account} />
    </MemoryRouter>,
  );

describe('HeaderAccount', () => {
  it('offers a guest the login page', () => {
    renderAccount({ kind: 'guest', loginHref: '/login?returnTo=%2Fshop' });
    expect(screen.getByRole('link', { name: 'התחברות' })).toHaveAttribute(
      'href',
      '/login?returnTo=%2Fshop',
    );
  });

  const customer = (pending = false, logoutFailed = false) => {
    const onLogout = vi.fn();
    const onLogoutAll = vi.fn();
    renderAccount({
      kind: 'customer',
      firstName: 'דנה',
      pending,
      logoutFailed,
      onLogout,
      onLogoutAll,
    });
    return { onLogout, onLogoutAll };
  };
  const menuButton = () => screen.getByRole('button', { name: 'שלום, דנה' });

  it('greets a customer by first name, the logouts in a closed menu', () => {
    customer();
    expect(menuButton()).toHaveAttribute('aria-expanded', 'false');
    expect(
      screen.queryByRole('link', { name: 'התחברות' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'התנתקות' }),
    ).not.toBeInTheDocument();
  });

  it('opens the menu with both logouts', () => {
    const { onLogout, onLogoutAll } = customer();
    fireEvent.click(menuButton());
    expect(menuButton()).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'התנתקות' }));
    expect(onLogout).toHaveBeenCalledOnce();

    fireEvent.click(menuButton());
    fireEvent.click(
      screen.getByRole('button', { name: 'התנתקות מכל המכשירים' }),
    );
    expect(onLogoutAll).toHaveBeenCalledOnce();
  });

  // covers checkout-order-history AC11, T8
  it('links to my orders from the menu', () => {
    customer();
    fireEvent.click(menuButton());
    expect(screen.getByRole('link', { name: 'ההזמנות שלי' })).toHaveAttribute(
      'href',
      '/orders',
    );
  });

  it('closes the menu on Escape and gives focus back', () => {
    customer();
    fireEvent.click(menuButton());
    fireEvent.keyDown(screen.getByRole('button', { name: 'התנתקות' }), {
      key: 'Escape',
    });
    expect(menuButton()).toHaveAttribute('aria-expanded', 'false');
    expect(menuButton()).toHaveFocus();
  });

  it('can not log out twice at once', () => {
    customer(true);
    fireEvent.click(menuButton());
    expect(screen.getByRole('button', { name: 'התנתקות' })).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'התנתקות מכל המכשירים' }),
    ).toBeDisabled();
  });

  // covers T12 (security review): a failed logout is said out loud
  it('says the logout failed, with the customer still greeted', () => {
    customer(false, true);
    expect(screen.getByRole('alert')).toHaveTextContent(
      'ההתנתקות לא הצליחה. נסו שוב.',
    );
    expect(menuButton()).toBeInTheDocument();
  });

  it('shows no error while logout has not failed', () => {
    customer();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows neither while the login is being restored', () => {
    renderAccount({ kind: 'checking' });
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
