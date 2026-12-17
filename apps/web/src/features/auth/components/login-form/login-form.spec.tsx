import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { AuthFailure } from '../../auth-failure';
import { LoginForm, type LoginFormProps } from './login-form';

// covers auth-age-gate AC2, AC9, T9

function renderForm(props: Partial<LoginFormProps> = {}) {
  const onSubmit = vi.fn();
  render(
    <LoginForm pending={false} failure={null} onSubmit={onSubmit} {...props} />,
  );
  return { onSubmit };
}

const email = () => screen.getByLabelText('אימייל');
const password = () => screen.getByLabelText('סיסמה');
const submit = () => screen.getByRole('button', { name: 'התחברות' });

describe('LoginForm', () => {
  it('labels each field with the right autocomplete', () => {
    renderForm();
    expect(email()).toHaveAttribute('autocomplete', 'email');
    expect(email()).toHaveAttribute('type', 'email');
    expect(password()).toHaveAttribute('autocomplete', 'current-password');
    expect(password()).toHaveAttribute('type', 'password');
  });

  // covers prominent errors: the summary counts the fields and takes focus
  it('marks the empty fields, sums them up above the form, and sends nothing', () => {
    const { onSubmit } = renderForm();
    fireEvent.click(submit());

    expect(email()).toHaveAttribute('aria-invalid', 'true');
    // covers prominent errors: each message says what to write
    expect(email()).toHaveAccessibleDescription('כתבו את האימייל שלכם');
    expect(password()).toHaveAttribute('aria-invalid', 'true');
    expect(password()).toHaveAccessibleDescription('כתבו סיסמה');
    const summary = screen.getByRole('alert', { name: 'יש 2 שדות לתקן' });
    expect(summary).toHaveFocus();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('moves to a field from its link in the summary', () => {
    renderForm();
    fireEvent.click(submit());
    fireEvent.click(screen.getByRole('link', { name: 'סיסמה' }));
    expect(password()).toHaveFocus();
  });

  it('drops a corrected field from the summary, and the summary once all are fixed', () => {
    renderForm();
    fireEvent.click(submit());
    fireEvent.change(email(), { target: { value: 'dana@example.com' } });
    expect(
      screen.getByRole('alert', { name: 'יש שדה אחד לתקן' }),
    ).toBeInTheDocument();
    fireEvent.change(password(), { target: { value: 'secret' } });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('clears a field’s error as it is corrected', () => {
    renderForm();
    fireEvent.click(submit());
    fireEvent.change(email(), { target: { value: 'dana@example.com' } });
    expect(email()).not.toHaveAttribute('aria-invalid');
  });

  it('sends the trimmed email and the password as typed', () => {
    const { onSubmit } = renderForm();
    fireEvent.change(email(), { target: { value: ' dana@example.com ' } });
    fireEvent.change(password(), { target: { value: ' secret ' } });
    fireEvent.click(submit());
    expect(onSubmit).toHaveBeenCalledWith({
      email: 'dana@example.com',
      password: ' secret ',
    });
  });

  it('can not be sent twice while pending', () => {
    renderForm({ pending: true });
    const button = screen.getByRole('button', { name: 'רגע…' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('type', 'submit');
  });

  // covers prominent errors: what happened as the title, what to do under it
  it.each<[AuthFailure, string, string]>([
    ['invalid-credentials', 'האימייל או הסיסמה שגויים', 'בדקו אותם ונסו שוב.'],
    ['too-many', 'יותר מדי ניסיונות', 'נסו שוב בעוד דקה.'],
  ])('shows the %s failure', (failure, title, text) => {
    renderForm({ failure });
    expect(screen.getByRole('alert', { name: title })).toHaveTextContent(text);
  });
});
