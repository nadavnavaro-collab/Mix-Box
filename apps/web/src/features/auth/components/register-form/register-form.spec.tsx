import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { RegisterForm, type RegisterFormProps } from './register-form';

// covers auth-age-gate AC1, AC7, AC9, T9

function renderForm(props: Partial<RegisterFormProps> = {}) {
  const onSubmit = vi.fn();
  render(
    <MemoryRouter>
      <RegisterForm
        pending={false}
        failure={null}
        loginHref="/login?returnTo=%2Fshop"
        onSubmit={onSubmit}
        {...props}
      />
    </MemoryRouter>,
  );
  return { onSubmit };
}

const field = (label: string) => screen.getByLabelText(label);
const type = (label: string, value: string) =>
  fireEvent.change(field(label), { target: { value } });
const submit = () =>
  fireEvent.click(screen.getByRole('button', { name: 'יצירת חשבון' }));
const addressToggle = () =>
  screen.getByRole('button', {
    name: /^(הוספת כתובת למשלוח \(לא חובה\)|הסתרת הכתובת)$/,
  });

function fillRequired() {
  type('שם פרטי', ' דנה ');
  type('שם משפחה', 'לוי');
  type('אימייל', 'dana@example.com');
  type('סיסמה', 'correct horse');
  type('אימות סיסמה', 'correct horse');
}

describe('RegisterForm', () => {
  it('labels each field with the right autocomplete, and asks no age and no terms', () => {
    renderForm();
    expect(field('שם פרטי')).toHaveAttribute('autocomplete', 'given-name');
    expect(field('שם משפחה')).toHaveAttribute('autocomplete', 'family-name');
    expect(field('אימייל')).toHaveAttribute('autocomplete', 'email');
    expect(field('סיסמה')).toHaveAttribute('autocomplete', 'new-password');
    expect(field('אימות סיסמה')).toHaveAttribute(
      'autocomplete',
      'new-password',
    );
    expect(field('טלפון (לא חובה)')).toHaveAttribute('autocomplete', 'tel');
    // No 18+ (AC7), terms (AC1) or marketing (checkout) box, though the demo had them
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('marks the required fields with a visual star and as required', () => {
    renderForm();
    for (const label of [
      'שם פרטי',
      'שם משפחה',
      'אימייל',
      'סיסמה',
      'אימות סיסמה',
    ]) {
      expect(field(label)).toBeRequired();
    }
    expect(field('טלפון (לא חובה)')).not.toBeRequired();
    expect(screen.getByText('שם פרטי').parentElement).toHaveTextContent(
      'שם פרטי *',
    );
  });

  it('takes the phone left to right, with an example', () => {
    renderForm();
    expect(field('טלפון (לא חובה)')).toHaveAttribute('dir', 'ltr');
    expect(field('טלפון (לא חובה)')).toHaveAttribute(
      'placeholder',
      '050-1234567',
    );
  });

  it('keeps the optional address collapsed until asked', () => {
    renderForm();
    expect(addressToggle()).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByLabelText('עיר')).not.toBeInTheDocument();

    expect(addressToggle()).toHaveAccessibleName(
      'הוספת כתובת למשלוח (לא חובה)',
    );
    fireEvent.click(addressToggle());

    expect(addressToggle()).toHaveAttribute('aria-expanded', 'true');
    expect(addressToggle()).toHaveAccessibleName('הסתרת הכתובת');
    expect(
      screen.getByText(
        'אם תמלאו עיר, רחוב ומספר בניין — הכתובת תישמר ככתובת ברירת המחדל.',
      ),
    ).toBeInTheDocument();
    expect(field('עיר')).toHaveAttribute('autocomplete', 'address-level2');
    expect(field('רחוב')).toHaveAttribute('autocomplete', 'address-line1');
    expect(field('מספר בניין')).toBeInTheDocument();
  });

  it('marks the required fields and sums them up, focused', () => {
    const { onSubmit } = renderForm();
    submit();
    expect(field('שם פרטי')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert', { name: 'יש 5 שדות לתקן' })).toHaveFocus();
    expect(field('אימות סיסמה')).toHaveAttribute('aria-invalid', 'true');
    expect(field('טלפון (לא חובה)')).not.toHaveAttribute('aria-invalid');
    // covers prominent errors: each message says what to write
    expect(field('שם פרטי')).toHaveAccessibleDescription('כתבו שם פרטי');
    expect(field('שם משפחה')).toHaveAccessibleDescription('כתבו שם משפחה');
    expect(field('אימייל')).toHaveAccessibleDescription('כתבו את האימייל שלכם');
    expect(field('סיסמה')).toHaveAccessibleDescription('כתבו סיסמה');
    expect(field('אימות סיסמה')).toHaveAccessibleDescription(
      'כתבו שוב את הסיסמה',
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('refuses a short password and a confirmation that differs', () => {
    renderForm();
    fillRequired();
    type('סיסמה', 'short');
    submit();
    expect(field('סיסמה')).toHaveAccessibleDescription(
      'הסיסמה קצרה מדי, כתבו לפחות 8 תווים',
    );
    expect(field('אימות סיסמה')).toHaveAccessibleDescription(
      'הסיסמאות לא תואמות',
    );
    expect(screen.getByRole('alert', { name: 'יש 2 שדות לתקן' })).toHaveFocus();
    fireEvent.click(screen.getByRole('link', { name: 'סיסמה' }));
    expect(field('סיסמה')).toHaveFocus();
  });

  it('sends the required fields alone (S8: no address)', () => {
    const { onSubmit } = renderForm();
    fillRequired();
    submit();
    expect(onSubmit).toHaveBeenCalledWith({
      firstName: 'דנה',
      lastName: 'לוי',
      email: 'dana@example.com',
      password: 'correct horse',
      confirmPassword: 'correct horse',
    });
  });

  it('opens a half-filled address and links to its missing parts', () => {
    const { onSubmit } = renderForm();
    fillRequired();
    fireEvent.click(addressToggle());
    type('עיר', 'חיפה');
    fireEvent.click(addressToggle());
    submit();

    expect(addressToggle()).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('alert', { name: 'יש 2 שדות לתקן' })).toHaveFocus();
    fireEvent.click(screen.getByRole('link', { name: 'רחוב' }));
    expect(field('רחוב')).toHaveFocus();
    expect(field('רחוב')).toHaveAccessibleDescription(
      'כתובת נשמרת רק עם עיר, רחוב ומספר בניין',
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('sends the phone and the whole address', () => {
    const { onSubmit } = renderForm();
    fillRequired();
    type('טלפון (לא חובה)', '052-1234567');
    fireEvent.click(addressToggle());
    type('עיר', 'חיפה');
    type('רחוב', 'הנביאים');
    type('מספר בניין', '12א');
    submit();
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        phone: '052-1234567',
        address: { city: 'חיפה', street: 'הנביאים', buildingNumber: '12א' },
      }),
    );
  });

  it('turns a taken email into a link to the login tab', () => {
    renderForm({ failure: 'email-taken' });
    const alert = screen.getByRole('alert', { name: 'האימייל כבר רשום' });
    expect(alert).toHaveTextContent('אפשר להתחבר איתו במקום להירשם.');
    expect(within(alert).getByRole('link', { name: 'להתחבר' })).toHaveAttribute(
      'href',
      '/login?returnTo=%2Fshop',
    );
  });

  it('shows the too-many-attempts message', () => {
    renderForm({ failure: 'too-many' });
    expect(
      screen.getByRole('alert', { name: 'יותר מדי ניסיונות' }),
    ).toHaveTextContent('נסו שוב בעוד דקה.');
  });

  it('can not be sent twice while pending', () => {
    renderForm({ pending: true });
    expect(screen.getByRole('button', { name: 'רגע…' })).toBeDisabled();
  });
});
