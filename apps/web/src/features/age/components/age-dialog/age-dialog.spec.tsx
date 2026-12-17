import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AgeDialog } from './age-dialog';

const YES = 'כן, אני בן/בת 18 ומעלה';
const NO = 'לא';

describe('AgeDialog', () => {
  it('answers yes or no', () => {
    const onAnswer = vi.fn();
    render(<AgeDialog open onAnswer={onAnswer} />);
    fireEvent.click(screen.getByRole('button', { name: YES }));
    fireEvent.click(screen.getByRole('button', { name: NO }));
    expect(onAnswer.mock.calls).toEqual([[true], [false]]);
  });

  it.each([
    [true, NO],
    [false, YES],
  ])(
    'while saving %s, says so on that button and disables both',
    (pendingAnswer, other) => {
      render(
        <AgeDialog open onAnswer={vi.fn()} pendingAnswer={pendingAnswer} />,
      );
      expect(screen.getByRole('button', { name: 'רגע…' })).toBeDisabled();
      expect(screen.getByRole('button', { name: other })).toBeDisabled();
    },
  );

  it('reports a failed save', () => {
    render(<AgeDialog open onAnswer={vi.fn()} isError />);
    expect(screen.getByRole('alert')).toHaveTextContent(
      'לא הצלחנו לשמור. נסו שוב.',
    );
  });
});
