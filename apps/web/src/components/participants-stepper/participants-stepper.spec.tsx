import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ParticipantsStepper } from './participants-stepper';

describe('ParticipantsStepper', () => {
  it('adds and removes one participant', () => {
    const onChange = vi.fn();
    render(<ParticipantsStepper value={6} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'להוסיף משתתף' }));
    fireEvent.click(screen.getByRole('button', { name: 'להוריד משתתף' }));
    expect(onChange.mock.calls).toEqual([[7], [5]]);
  });

  it('stops at 2', () => {
    render(<ParticipantsStepper value={2} onChange={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'להוריד משתתף' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'להוסיף משתתף' })).toBeEnabled();
  });

  // covers PR #48 review: the shared Stepper's look and accessibility model
  it('announces the count with its unit, in the shared stepper look', () => {
    render(<ParticipantsStepper value={6} onChange={vi.fn()} />);
    expect(screen.getByLabelText('6 משתתפים')).toHaveTextContent('6');
    expect(screen.getByRole('button', { name: 'להוסיף משתתף' })).toHaveClass(
      'size-9',
    );
  });

  it('shows a fixed box’s count without changing it', () => {
    render(<ParticipantsStepper value={2} onChange={vi.fn()} fixed />);
    expect(screen.getByRole('button', { name: 'להוסיף משתתף' })).toBeDisabled();
    expect(
      screen.getByText('הבוקס הזה מיועד ל־2 משתתפים.'),
    ).toBeInTheDocument();
  });
});
