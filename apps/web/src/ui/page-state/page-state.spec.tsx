import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { PageState } from './page-state';

describe('PageState', () => {
  it('shows loading as a status', () => {
    render(<PageState kind="loading" />);
    expect(screen.getByRole('status')).toHaveTextContent('טוענים…');
  });

  it('shows an error with a retry button', () => {
    const onRetry = vi.fn();
    render(<PageState kind="error" onRetry={onRetry} />);
    // covers prominent errors: the page error is a danger Alert
    expect(screen.getByRole('alert', { name: 'משהו השתבש' })).toHaveTextContent(
      'לא הצלחנו לטעון את המידע. נסו שוב בעוד רגע.',
    );
    fireEvent.click(screen.getByRole('button', { name: 'לנסות שוב' }));
    expect(onRetry).toHaveBeenCalled();
  });

  it('shows an empty state with its title', () => {
    render(<PageState kind="empty" title="אין כאן מוצרים כרגע" />);
    expect(
      screen.getByRole('heading', { name: 'אין כאן מוצרים כרגע' }),
    ).toBeInTheDocument();
  });

  it('links back to the shop when not found', () => {
    render(
      <MemoryRouter>
        <PageState kind="not-found" />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: 'חזרה לחנות' })).toHaveAttribute(
      'href',
      '/shop',
    );
  });
});
