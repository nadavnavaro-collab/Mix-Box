import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { preGameFor } from '../../../../testing/box-fixtures';
import {
  dateNightEvent,
  preGameEvent,
} from '../../../../testing/questionnaire-fixtures';
import { EventCarousel, type EventCarouselProps } from './event-carousel';

const setup = (props: Partial<EventCarouselProps> = {}) => {
  const onSelect = vi.fn();
  render(
    <EventCarousel
      eventTypes={[preGameEvent, dateNightEvent]}
      onSelect={onSelect}
      preview={{ kind: 'ready', box: preGameFor(7) }}
      {...props}
    />,
  );
  return onSelect;
};

describe('EventCarousel', () => {
  it('shows the chosen event: position, title, box, reason and what is in the box', () => {
    setup({ selected: 'pre-game' });
    expect(screen.getByText('1 מתוך 2')).toBeInTheDocument();
    expect(screen.getByText('Pre-Game Box')).toBeInTheDocument();
    expect(screen.getByText(preGameEvent.reason)).toBeInTheDocument();
    expect(screen.getByText('מה בבוקס · ל־7 משתתפים')).toBeInTheDocument();
    expect(screen.getByText('קולה ×4')).toBeInTheDocument();
    expect(
      screen.getByRole('list', { name: 'צבע לכל קבוצה' }),
    ).toHaveTextContent('שתייהנשנושיםמשחקיםאביזרים');
  });

  it('wraps around with the arrows', () => {
    const onSelect = setup({ selected: 'pre-game' });
    fireEvent.click(screen.getByRole('button', { name: 'הבוקס הקודם' }));
    fireEvent.click(screen.getByRole('button', { name: 'הבוקס הבא' }));
    expect(onSelect.mock.calls).toEqual([['date-night'], ['date-night']]);
  });

  it('marks only the chosen card as pressed', () => {
    setup({ selected: 'date-night' });
    expect(
      screen.getByRole('button', { name: dateNightEvent.title }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(
      screen.getByRole('button', { name: preGameEvent.title }),
    ).toHaveAttribute('aria-pressed', 'false');
    expect(
      screen.getByRole('button', { name: 'מעבר לערב זוגי' }),
    ).toHaveAttribute('aria-current', 'true');
  });

  it.each([
    ['loading', 'אורזים את הבוקס…'],
    ['error', 'לא הצלחנו לטעון את התכולה כרגע.'],
  ] as const)('says so while the box is %s', (kind, text) => {
    setup({ preview: { kind } });
    expect(screen.getByText(text)).toBeInTheDocument();
  });
});
