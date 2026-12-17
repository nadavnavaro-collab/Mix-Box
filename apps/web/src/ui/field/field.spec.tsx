import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Field, FieldGroup } from './field';

describe('Field', () => {
  it('ties its label to the control', () => {
    render(<Field label="שם">{(id) => <input id={id} />}</Field>);
    expect(screen.getByRole('textbox', { name: 'שם' })).toBeInTheDocument();
  });

  it('leaves a valid label in the usual ink', () => {
    render(<Field label="שם">{(id) => <input id={id} />}</Field>);
    expect(screen.getByText('שם')).not.toHaveClass('text-danger-ink');
  });

  // covers prominent errors: the label, the message and its icon say what to fix
  describe('with an error', () => {
    const renderInvalid = () =>
      render(
        <Field label="עיר" error="כתבו את העיר למשלוח" required>
          {(id, errorId) => <input id={id} aria-describedby={errorId} />}
        </Field>,
      );

    it('ties the message to the control, without the icon', () => {
      renderInvalid();
      expect(
        screen.getByRole('textbox', { name: 'עיר' }),
      ).toHaveAccessibleDescription('כתבו את העיר למשלוח');
    });

    it('turns the label to danger ink', () => {
      renderInvalid();
      expect(screen.getByText('עיר').parentElement).toHaveClass(
        'text-danger-ink',
      );
    });

    it('shows the message bold, in danger ink, beside a hidden icon', () => {
      renderInvalid();
      const message = screen.getByText('כתבו את העיר למשלוח');
      expect(message).toHaveClass(
        'text-message',
        'font-semibold',
        'text-danger-ink',
      );
      const icon = message.querySelector('svg');
      expect(icon).toHaveAttribute('aria-hidden', 'true');
    });
  });
});

describe('FieldGroup', () => {
  it('names what it wraps through aria-labelledby', () => {
    render(
      <FieldGroup label="קטגוריה">
        {(labelId) => <nav aria-labelledby={labelId} />}
      </FieldGroup>,
    );
    expect(
      screen.getByRole('navigation', { name: 'קטגוריה' }),
    ).toBeInTheDocument();
  });
});
