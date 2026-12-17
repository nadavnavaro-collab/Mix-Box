import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Stepper, type StepperProps } from './stepper';

// covers PR #48 review (one − / + control for the box page and the editor)
const labels: StepperProps['labels'] = {
  more: 'להוסיף כוס',
  less: 'להוריד כוס',
  count: (count) => `${count} כוסות`,
};

const setup = (props: Partial<StepperProps> = {}) => {
  const onChange = vi.fn();
  render(
    <Stepper value={4} min={1} labels={labels} onChange={onChange} {...props} />,
  );
  return {
    onChange,
    more: screen.getByRole('button', { name: 'להוסיף כוס' }),
    less: screen.getByRole('button', { name: 'להוריד כוס' }),
  };
};

describe('Stepper', () => {
  it('+ and − change the value by one', () => {
    const { onChange, more, less } = setup();
    fireEvent.click(more);
    fireEvent.click(less);
    expect(onChange.mock.calls).toEqual([[5], [3]]);
  });

  it('announces the value politely, by its label', () => {
    setup();
    const count = screen.getByRole('status');
    expect(count).toHaveTextContent('4');
    expect(count).toHaveAttribute('aria-live', 'polite');
    expect(screen.getByLabelText('4 כוסות')).toBe(count);
  });

  it('− stops at the minimum', () => {
    const { less, more } = setup({ value: 2, min: 2 });
    expect(less).toBeDisabled();
    expect(more).toBeEnabled();
  });

  it('+ has no limit without a maximum', () => {
    const { more } = setup({ value: 999 });
    expect(more).toBeEnabled();
  });

  it('+ stops at the maximum', () => {
    const { more, less } = setup({ value: 3, max: 3 });
    expect(more).toBeDisabled();
    expect(less).toBeEnabled();
  });

  it('disabled shows the value without changing it', () => {
    const { more, less } = setup({ disabled: true });
    expect(more).toBeDisabled();
    expect(less).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent('4');
  });

  it('shows the unit under the value, hidden from the announcement', () => {
    setup({ labels: { ...labels, unit: 'כוסות' } });
    expect(screen.getByText('כוסות')).toHaveAttribute('aria-hidden', 'true');
  });

  it('has one look: square − / + buttons', () => {
    const { more, less } = setup();
    expect(more).toHaveClass('size-9');
    expect(less).toHaveClass('size-9');
  });
});
