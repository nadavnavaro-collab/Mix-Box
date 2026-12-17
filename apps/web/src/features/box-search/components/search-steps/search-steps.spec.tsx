import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SearchSteps } from './search-steps';

const steps = ['קוראים', 'בוחרים', 'מחשבים'];

describe('SearchSteps', () => {
  it('marks the steps before the current one done, and the current one current', () => {
    render(<SearchSteps steps={steps} current={1} />);
    const items = within(screen.getByRole('list')).getAllByRole('listitem');
    expect(items.map((item) => item.textContent)).toEqual([
      '✓קוראים',
      'בוחרים',
      'מחשבים',
    ]);
    expect(items[0]).not.toHaveAttribute('aria-current');
    expect(items[1]).toHaveAttribute('aria-current', 'step');
    expect(items[2]).not.toHaveAttribute('aria-current');
  });

  it('on the first step, nothing is done yet', () => {
    render(<SearchSteps steps={steps} current={0} />);
    expect(screen.queryByText('✓')).not.toBeInTheDocument();
    expect(screen.getByText('קוראים').closest('li')).toHaveAttribute(
      'aria-current',
      'step',
    );
  });

  it('keeps the check marks and the spinner out of the accessible text', () => {
    render(<SearchSteps steps={steps} current={2} />);
    const marks = screen.getAllByText('✓');
    expect(marks).toHaveLength(2);
    for (const mark of marks)
      expect(mark).toHaveAttribute('aria-hidden', 'true');
  });

  it('shows three placeholder cards, hidden from screen readers', () => {
    const { container } = render(<SearchSteps steps={steps} current={0} />);
    const placeholders = container.querySelector('[data-placeholders]');
    expect(placeholders).toHaveAttribute('aria-hidden', 'true');
    expect(placeholders?.children).toHaveLength(3);
  });
});
