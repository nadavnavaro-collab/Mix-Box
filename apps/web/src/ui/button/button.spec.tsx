import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it } from 'vitest';
import { Button } from './button';

describe('Button', () => {
  it('is a plain button by default', () => {
    render(<Button>שמירה</Button>);
    expect(screen.getByRole('button', { name: 'שמירה' })).toHaveAttribute(
      'type',
      'button',
    );
  });

  it("lets the caller's class override the variant", () => {
    render(<Button className="px-8">שמירה</Button>);
    const button = screen.getByRole('button');
    expect(button).toHaveClass('px-8');
    expect(button).not.toHaveClass('px-5');
  });

  it('passes the ref to the element', () => {
    const ref = createRef<HTMLButtonElement>();
    render(<Button ref={ref}>שמירה</Button>);
    expect(ref.current).toBe(screen.getByRole('button'));
  });

  it('has a quiet ghost look and a small and an icon size', () => {
    render(
      <>
        <Button variant="ghost" size="sm">
          הסרה
        </Button>
        <Button variant="secondary" size="icon" aria-label="להוסיף">
          +
        </Button>
      </>,
    );
    expect(screen.getByRole('button', { name: 'הסרה' })).toHaveClass(
      'min-h-11',
      'text-brand',
    );
    expect(screen.getByRole('button', { name: 'להוסיף' })).toHaveClass(
      'size-9',
    );
  });

  // covers persistent-cart AC9, T14: the − / + keep their 36px look but are
  // touched over 44px (4px of invisible hit area on every side)
  it('gives the icon size a 44px touch target', () => {
    render(
      <Button variant="secondary" size="icon" aria-label="להוסיף">
        +
      </Button>,
    );
    expect(screen.getByRole('button', { name: 'להוסיף' })).toHaveClass(
      'relative',
      'after:absolute',
      'after:-inset-1',
    );
  });
});
