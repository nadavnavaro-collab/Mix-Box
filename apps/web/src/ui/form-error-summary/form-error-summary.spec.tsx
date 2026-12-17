import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { FormErrorSummary } from './form-error-summary';

const city = { name: 'city', label: 'עיר' };
const building = { name: 'buildingNumber', label: 'מספר בניין' };

describe('FormErrorSummary', () => {
  it('shows nothing while every field is fine', () => {
    const { container } = render(
      <FormErrorSummary fields={[]} onPick={vi.fn()} />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  // covers prominent errors: how many fields to fix, each one a link
  it('counts the fields to fix and lists each by its label', () => {
    render(<FormErrorSummary fields={[city, building]} onPick={vi.fn()} />);
    const alert = screen.getByRole('alert', { name: 'יש 2 שדות לתקן' });
    const links = within(alert).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual([
      'עיר',
      'מספר בניין',
    ]);
  });

  it('says one field in words', () => {
    render(<FormErrorSummary fields={[city]} onPick={vi.fn()} />);
    expect(
      screen.getByRole('alert', { name: 'יש שדה אחד לתקן' }),
    ).toBeInTheDocument();
  });

  it('picks the field behind a link instead of following it', () => {
    const onPick = vi.fn();
    render(<FormErrorSummary fields={[city, building]} onPick={onPick} />);
    const link = screen.getByRole('link', { name: 'מספר בניין' });
    const event = new MouseEvent('click', { bubbles: true, cancelable: true });
    fireEvent(link, event);
    expect(onPick).toHaveBeenCalledWith('buildingNumber');
    expect(event.defaultPrevented).toBe(true);
  });

  it('takes focus when it appears', () => {
    render(<FormErrorSummary fields={[city]} onPick={vi.fn()} />);
    expect(screen.getByRole('alert')).toHaveFocus();
  });

  it('keeps focus where the customer is while they fix fields', () => {
    const { rerender } = render(
      <>
        <input aria-label="עיר" />
        <FormErrorSummary
          fields={[city, building]}
          onPick={vi.fn()}
          showKey={1}
        />
      </>,
    );
    screen.getByRole('textbox').focus();
    rerender(
      <>
        <input aria-label="עיר" />
        <FormErrorSummary fields={[building]} onPick={vi.fn()} showKey={1} />
      </>,
    );
    expect(screen.getByRole('textbox')).toHaveFocus();
    expect(screen.getByRole('alert')).toHaveAccessibleName('יש שדה אחד לתקן');
  });

  it('takes focus again on the next failed submit', () => {
    const { rerender } = render(
      <>
        <input aria-label="עיר" />
        <FormErrorSummary fields={[city]} onPick={vi.fn()} showKey={1} />
      </>,
    );
    screen.getByRole('textbox').focus();
    rerender(
      <>
        <input aria-label="עיר" />
        <FormErrorSummary fields={[city]} onPick={vi.fn()} showKey={2} />
      </>,
    );
    expect(screen.getByRole('alert')).toHaveFocus();
  });
});
