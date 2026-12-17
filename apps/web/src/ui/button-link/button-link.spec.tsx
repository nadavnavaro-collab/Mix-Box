import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ButtonLink } from './button-link';

function Location() {
  const { pathname, hash } = useLocation();
  return <output>{pathname + hash}</output>;
}

function renderLink(to: string) {
  render(
    <MemoryRouter>
      <ButtonLink to={to} variant="secondary" className="mt-2">
        לבוקסים
      </ButtonLink>
      <Location />
    </MemoryRouter>,
  );
  return screen.getByRole('link', { name: 'לבוקסים' });
}

describe('ButtonLink', () => {
  it('navigates in the app with the button look, and lets the caller add classes', () => {
    const link = renderLink('/shop');
    expect(link).toHaveAttribute('href', '/shop');
    expect(link).toHaveClass('border-brand', 'text-brand', 'mt-2');
  });

  // covers PR #55 review: no plain-anchor branch; Layout scrolls to the hash
  it('takes a section target through the router too, so Layout scrolls to it', () => {
    const link = renderLink('/#popular');
    expect(link).toHaveAttribute('href', '/#popular');
    fireEvent.click(link);
    expect(screen.getByRole('status')).toHaveTextContent('/#popular');
  });
});
