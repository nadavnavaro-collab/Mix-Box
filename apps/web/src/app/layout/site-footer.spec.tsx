import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { SiteFooter } from './site-footer';

describe('SiteFooter', () => {
  it('links to the main places and states the project and the age rule', () => {
    render(
      <MemoryRouter>
        <SiteFooter />
      </MemoryRouter>,
    );
    const footer = screen.getByRole('contentinfo');
    const nav = within(footer).getByRole('navigation', { name: 'קישורים בתחתית' });
    expect(within(nav).getByRole('link', { name: 'בנו בוקס' })).toHaveAttribute(
      'href',
      '/build-your-box',
    );
    expect(within(nav).getByRole('link', { name: 'חנות' })).toHaveAttribute(
      'href',
      '/shop',
    );
    expect(
      within(nav).getByRole('link', { name: 'איך זה עובד' }),
    ).toHaveAttribute('href', '/#how');
    expect(footer).toHaveTextContent(
      'פרויקט לימודי — אין מכירה, תשלום או משלוח אמיתיים.',
    );
    expect(footer).toHaveTextContent('מכירת אלכוהול לבני 18 ומעלה בלבד.');
  });

  // covers PR #55 review: a router link to `/#how`; Layout does the scrolling
  it('takes "how it works" through the router to the Home section', () => {
    function Location() {
      const { pathname, hash } = useLocation();
      return <output>{pathname + hash}</output>;
    }
    render(
      <MemoryRouter initialEntries={['/shop']}>
        <SiteFooter />
        <Location />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('link', { name: 'איך זה עובד' }));
    expect(screen.getByRole('status')).toHaveTextContent('/#how');
  });
});
