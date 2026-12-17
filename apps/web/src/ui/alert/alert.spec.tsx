import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Alert } from './alert';

// jsdom has neither scrollIntoView nor matchMedia: stub both per test
const scrollIntoView = vi.fn();
let reducedMotion = false;

beforeEach(() => {
  scrollIntoView.mockReset();
  reducedMotion = false;
  Element.prototype.scrollIntoView = scrollIntoView;
  vi.stubGlobal(
    'matchMedia',
    (query: string) =>
      ({
        matches: query.includes('reduce') && reducedMotion,
        media: query,
      }) as MediaQueryList,
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Alert', () => {
  it('reads a danger out at once, named by its title', () => {
    render(<Alert tone="danger" title="החיפוש לא זמין כרגע" />);
    expect(
      screen.getByRole('alert', { name: 'החיפוש לא זמין כרגע' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it.each(['warning', 'info'] as const)(
    'reads a %s out politely, as a status',
    (tone) => {
      render(<Alert tone={tone} title="הרבה חיפושים בזמן קצר" />);
      expect(
        screen.getByRole('status', { name: 'הרבה חיפושים בזמן קצר' }),
      ).toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    },
  );

  it('shows the title, the text, the action and the children', () => {
    render(
      <Alert
        tone="danger"
        title="יש 2 שדות לתקן"
        text="בדקו ונסו שוב."
        action={<button type="button">לבחירה המהירה</button>}
      >
        <ul aria-label="השדות">
          <li>עיר</li>
        </ul>
      </Alert>,
    );
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('יש 2 שדות לתקן');
    expect(alert).toHaveTextContent('בדקו ונסו שוב.');
    expect(
      screen.getByRole('button', { name: 'לבחירה המהירה' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'השדות' })).toHaveTextContent(
      'עיר',
    );
  });

  it('keeps its icon away from screen readers', () => {
    render(<Alert tone="info" title="איזה ערב אתם מתכננים?" />);
    const status = screen.getByRole('status');
    const icon = status.querySelector('svg');
    expect(icon?.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(status).toHaveAccessibleName('איזה ערב אתם מתכננים?');
  });

  it.each([
    ['danger', 'border-danger-line', 'bg-danger-wash'],
    ['warning', 'border-warning-line', 'bg-warning-soft'],
    ['info', 'border-line-strong', 'bg-brand-soft'],
  ] as const)('dresses a %s in its own colours', (tone, border, background) => {
    render(<Alert tone={tone} title="כותרת" />);
    const box = screen.getByText('כותרת').closest('[role]');
    expect(box).toHaveClass('border-2', border, background, 'rounded-alert');
  });

  it('nudges and lifts only a danger', () => {
    const { rerender } = render(<Alert tone="danger" title="נכשל" />);
    expect(screen.getByRole('alert')).toHaveClass(
      'shadow-alert',
      'motion-safe:animate-nudge',
    );
    rerender(<Alert tone="warning" title="נכשל" />);
    expect(screen.getByRole('status')).not.toHaveClass(
      'shadow-alert',
      'motion-safe:animate-nudge',
    );
  });

  it('does not move focus unless asked', () => {
    render(<Alert tone="danger" title="נכשל" />);
    expect(screen.getByRole('alert')).not.toHaveFocus();
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it('scrolls into view smoothly and takes focus when focusOnShow', () => {
    render(<Alert tone="danger" title="התשלום לא הושלם" focusOnShow />);
    const alert = screen.getByRole('alert');
    expect(alert).toHaveFocus();
    expect(alert).toHaveAttribute('tabindex', '-1');
    expect(scrollIntoView).toHaveBeenCalledWith({
      block: 'nearest',
      behavior: 'smooth',
    });
  });

  it('jumps without animating the scroll when motion is reduced', () => {
    reducedMotion = true;
    render(<Alert tone="danger" title="התשלום לא הושלם" focusOnShow />);
    expect(scrollIntoView).toHaveBeenCalledWith({
      block: 'nearest',
      behavior: 'auto',
    });
  });

  it('shows itself again when its message changes', () => {
    const { rerender } = render(
      <>
        <button type="button">אחר</button>
        <Alert tone="danger" title="ראשון" focusOnShow />
      </>,
    );
    screen.getByRole('button', { name: 'אחר' }).focus();
    rerender(
      <>
        <button type="button">אחר</button>
        <Alert tone="danger" title="שני" focusOnShow />
      </>,
    );
    expect(screen.getByRole('alert', { name: 'שני' })).toHaveFocus();
    expect(scrollIntoView).toHaveBeenCalledTimes(2);
  });

  it('stays put while its message and show key stay the same', () => {
    const { rerender } = render(
      <Alert tone="danger" title="נכשל" focusOnShow showKey={1} />,
    );
    screen.getByRole('alert').blur();
    rerender(<Alert tone="danger" title="נכשל" focusOnShow showKey={1} />);
    expect(screen.getByRole('alert')).not.toHaveFocus();
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it('with a show key, updates a new message in place', () => {
    const { rerender } = render(
      <Alert tone="danger" title="יש 2 שדות לתקן" focusOnShow showKey={1} />,
    );
    screen.getByRole('alert').blur();
    rerender(
      <Alert tone="danger" title="יש שדה אחד לתקן" focusOnShow showKey={1} />,
    );
    expect(screen.getByRole('alert')).toHaveAccessibleName('יש שדה אחד לתקן');
    expect(screen.getByRole('alert')).not.toHaveFocus();
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it('shows itself again for a new show key, even with the same message', () => {
    const { rerender } = render(
      <Alert tone="danger" title="נכשל" focusOnShow showKey={1} />,
    );
    screen.getByRole('alert').blur();
    rerender(<Alert tone="danger" title="נכשל" focusOnShow showKey={2} />);
    expect(screen.getByRole('alert')).toHaveFocus();
    expect(scrollIntoView).toHaveBeenCalledTimes(2);
  });
});
