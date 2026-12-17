import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BoxNotice } from './box-notice';

describe('BoxNotice', () => {
  // covers prominent errors: why the box differs is information, not a failure
  it('reads why a line differs as an info status', () => {
    render(
      <BoxNotice
        notice={{ kind: 'OUT_OF_STOCK', productName: 'קשיות קוקטייל' }}
      />,
    );
    expect(
      screen.getByRole('status', { name: 'קשיות קוקטייל אזל מהמלאי.' }),
    ).toHaveClass('bg-brand-soft');
  });
});
