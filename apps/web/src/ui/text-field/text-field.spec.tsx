import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TextField } from './text-field';

describe('TextField', () => {
  it('is labelled and passes input props and classes through', () => {
    render(
      <TextField
        label="חיפוש"
        type="search"
        placeholder="קולה"
        maxLength={60}
        className="mt-2"
      />,
    );
    const input = screen.getByRole('searchbox', { name: 'חיפוש' });
    expect(input).toHaveAttribute('placeholder', 'קולה');
    expect(input).toHaveAttribute('maxlength', '60');
    expect(input).toHaveClass('rounded-xl', 'mt-2');
    expect(input).not.toHaveAttribute('aria-invalid');
  });

  // covers auth-age-gate AC9, T9: an invalid field says so, and why
  it('marks an invalid field and describes it by its message', () => {
    render(<TextField label="אימייל" error="כתובת אימייל לא תקינה" />);
    const input = screen.getByRole('textbox', { name: 'אימייל' });
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('כתובת אימייל לא תקינה');
    expect(input).toHaveClass('border-danger-line');
  });

  // covers prominent errors: a 2px danger border on a washed background
  it('makes an invalid field stand out', () => {
    render(<TextField label="עיר" error="כתבו את העיר למשלוח" />);
    expect(screen.getByRole('textbox', { name: 'עיר' })).toHaveClass(
      'border-2',
      'border-danger-line',
      'bg-danger-wash',
    );
  });

  it('keeps a valid field plain', () => {
    render(<TextField label="עיר" />);
    expect(screen.getByRole('textbox', { name: 'עיר' })).not.toHaveClass(
      'border-2',
      'bg-danger-wash',
    );
  });

  it('shows a required field’s star to the eye only', () => {
    render(<TextField label="שם פרטי" required />);
    const input = screen.getByRole('textbox', { name: 'שם פרטי' });
    expect(input).toBeRequired();
    expect(screen.getByText('*')).toHaveAttribute('aria-hidden', 'true');
  });

  it('has a large size for forms that stand alone', () => {
    render(<TextField label="אימייל" fieldSize="lg" />);
    expect(screen.getByRole('textbox', { name: 'אימייל' })).toHaveClass(
      'h-12',
      'text-control',
    );
  });
});
