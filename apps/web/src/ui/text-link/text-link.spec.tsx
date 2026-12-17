import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { TextLink } from './text-link';

describe('TextLink', () => {
  it('links with the shared inline style, and lets the caller add classes', () => {
    render(
      <MemoryRouter>
        <TextLink to="/shop" className="mt-2">
          לחנות
        </TextLink>
      </MemoryRouter>,
    );
    const link = screen.getByRole('link', { name: 'לחנות' });
    expect(link).toHaveAttribute('href', '/shop');
    expect(link).toHaveClass('font-bold', 'text-brand', 'underline', 'mt-2');
  });
});
