import type { BoxSearchPick } from '@mixbox/contracts';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { SearchState } from '../../search-state';
import { BoxSearchPanel, type BoxSearchPanelProps } from './box-search-panel';

const gameNight: BoxSearchPick = {
  urlName: 'game-night',
  title: 'ערב משחקים',
  description: 'משחק קופסה, פופקורן ותחרות ידידותית.',
  imagePath: '/boxes/game-night.svg',
  participants: 8,
};
const friendsNight: BoxSearchPick = {
  ...gameNight,
  urlName: 'friends-night',
  title: 'ערב חברים',
};

const setup = (props: Partial<BoxSearchPanelProps> = {}) => {
  const handlers = {
    onText: vi.fn(),
    onSearch: vi.fn(),
    onPick: vi.fn(),
    onQuickPick: vi.fn(),
    onParticipants: vi.fn(),
  };
  render(
    <BoxSearchPanel
      text=""
      state={{ kind: 'idle' }}
      participants={8}
      fixedCount={() => null}
      {...handlers}
      {...props}
    />,
  );
  return handlers;
};

describe('BoxSearchPanel', () => {
  it('counts the characters and says not to write personal details', () => {
    setup({ text: 'ערב חברים' });
    expect(
      screen.getByText('9 / 500 · אל תכתבו פרטים אישיים'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('איזה ערב אתם מתכננים?')).toHaveAttribute(
      'maxlength',
      '500',
    );
  });

  it('searches the typed text, and not while it is blank', () => {
    const { onSearch, onText } = setup({ text: '  ' });
    const submit = screen.getByRole('button', { name: 'מצאו לי חבילה' });
    expect(submit).toBeDisabled();
    fireEvent.change(screen.getByLabelText('איזה ערב אתם מתכננים?'), {
      target: { value: 'ערב רגוע' },
    });
    expect(onText).toHaveBeenCalledWith('ערב רגוע');
    expect(onSearch).not.toHaveBeenCalled();
  });

  it('submits the text', () => {
    const { onSearch } = setup({ text: 'ערב רגוע לארבעה' });
    fireEvent.click(screen.getByRole('button', { name: 'מצאו לי חבילה' }));
    expect(onSearch).toHaveBeenCalledWith('ערב רגוע לארבעה');
  });

  it('an example fills the text box to edit, and searches nothing yet', () => {
    const { onText, onSearch } = setup();
    const example = 'ערב רומנטי לזוג עם יין ומשחק שיחה';
    fireEvent.click(screen.getByRole('button', { name: example }));
    expect(onText).toHaveBeenCalledWith(example);
    expect(onSearch).not.toHaveBeenCalled();
    expect(screen.getByLabelText('איזה ערב אתם מתכננים?')).toHaveFocus();
  });

  it('shows the search steps while it runs, and waits', () => {
    setup({ text: 'ערב', state: { kind: 'loading', step: 1 } });
    expect(
      screen.getAllByRole('listitem').map((item) => item.textContent),
    ).toEqual([
      '✓קוראים את מה שכתבתם',
      'בוחרים מתוך הערבים שלנו',
      'מחשבים כמויות',
    ]);
    expect(
      within(screen.getByRole('list'))
        .getByText('בוחרים מתוך הערבים שלנו')
        .closest('li'),
    ).toHaveAttribute('aria-current', 'step');
    expect(
      screen.getByRole('button', { name: 'מצאו לי חבילה' }),
    ).toBeDisabled();
  });

  it('announces only the current step, once', () => {
    setup({ text: 'ערב', state: { kind: 'loading', step: 2 } });
    expect(screen.getByRole('status')).toHaveTextContent(/^מחשבים כמויות$/);
    // The steps list sits outside the polite answer region, so a tick is
    // announced by the status alone
    const answer = document.querySelector('[aria-live="polite"]');
    expect(answer).toBeEmptyDOMElement();
  });

  it('announces nothing and shows no steps before a search', () => {
    setup();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('names the first of several picks the best match', () => {
    setup({
      state: {
        kind: 'picks',
        participants: 8,
        participantsGuessed: false,
        picks: [gameNight, friendsNight],
      },
    });
    expect(
      screen.getByRole('button', { name: '1. ערב משחקים, ל־8 משתתפים' }),
    ).toHaveAccessibleDescription('ההתאמה הטובה ביותר');
    expect(
      screen.getByRole('button', { name: '2. ערב חברים, ל־8 משתתפים' }),
    ).not.toHaveAccessibleDescription();
    expect(screen.getAllByText('ההתאמה הטובה ביותר')).toHaveLength(1);
  });

  it('does not call a single pick the best match', () => {
    setup({
      state: {
        kind: 'picks',
        participants: 8,
        participantsGuessed: false,
        picks: [gameNight],
      },
    });
    expect(screen.queryByText('ההתאמה הטובה ביותר')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '1. ערב משחקים, ל־8 משתתפים' }),
    ).not.toHaveAccessibleDescription();
  });

  it.each([
    ['unclear', 'איזה ערב אתם מתכננים?'],
    ['off-topic', 'אנחנו עוזרים רק בבחירת בוקס לערב'],
  ] as const)('explains a %s answer', (kind, title) => {
    setup({ state: { kind } });
    expect(screen.getByText(title, { selector: 'strong' })).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'לבחירה המהירה' }),
    ).not.toBeInTheDocument();
  });

  // covers prominent errors: only a failure is red; waiting is amber, a question is soft
  it.each([
    ['unavailable', 'alert', 'החיפוש לא זמין כרגע'],
    ['busy', 'status', 'הרבה חיפושים בזמן קצר'],
    ['unclear', 'status', 'איזה ערב אתם מתכננים?'],
    ['off-topic', 'status', 'אנחנו עוזרים רק בבחירת בוקס לערב'],
  ] as const)('reads a %s answer as an %s', (kind, role, title) => {
    setup({ state: { kind } as SearchState });
    expect(screen.getByRole(role, { name: title })).toBeInTheDocument();
  });

  it.each([
    ['unavailable', 'החיפוש לא זמין כרגע'],
    ['busy', 'הרבה חיפושים בזמן קצר'],
  ] as const)('when %s, offers the quick pick', (kind, title) => {
    const { onQuickPick } = setup({ state: { kind } as SearchState });
    expect(screen.getByText(title)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'לבחירה המהירה' }));
    expect(onQuickPick).toHaveBeenCalledOnce();
  });

  it('lists the picks best first and picks one', () => {
    const { onPick } = setup({
      shown: 'game-night',
      state: {
        kind: 'picks',
        participants: 8,
        participantsGuessed: false,
        picks: [gameNight, friendsNight],
      },
    });
    expect(
      screen.getByText('2 הבוקסים שהכי מתאימים ל־8 משתתפים · הפירוט למטה'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '1. ערב משחקים, ל־8 משתתפים' }),
    ).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(
      screen.getByRole('button', { name: '2. ערב חברים, ל־8 משתתפים' }),
    );
    expect(onPick).toHaveBeenCalledWith(friendsNight);
  });

  it('says when the count was guessed, and points to where to change it', () => {
    setup({
      participants: 6,
      state: {
        kind: 'picks',
        participants: 6,
        participantsGuessed: true,
        picks: [{ ...gameNight, participants: 6 }],
      },
    });
    expect(
      screen.getByText('הבוקס שהכי מתאים ל־6 משתתפים · הפירוט למטה'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'לא כתבתם כמה אתם, אז בחרנו ל־6. אפשר לשנות ב״כמה אנשים מגיעים?״.',
      ),
    ).toBeInTheDocument();
  });

  it('asks how many are coming once there are picks, starting from the count found', () => {
    const { onParticipants } = setup({
      shown: 'game-night',
      participants: 8,
      state: {
        kind: 'picks',
        participants: 8,
        participantsGuessed: false,
        picks: [gameNight, friendsNight],
      },
    });
    expect(
      screen.getByRole('heading', { name: 'כמה אנשים מגיעים?' }),
    ).toBeInTheDocument();
    expect(screen.getByText('8', { selector: 'output' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'להוסיף משתתף' }));
    expect(onParticipants).toHaveBeenCalledWith(9);
  });

  it('does not ask how many before there are picks', () => {
    setup({ state: { kind: 'unclear' } });
    expect(
      screen.queryByRole('heading', { name: 'כמה אנשים מגיעים?' }),
    ).not.toBeInTheDocument();
  });

  it("follows the shopper's count in the title and on every pick, but not on a box made for a set count", () => {
    setup({
      shown: 'game-night',
      participants: 10,
      fixedCount: (urlName) => (urlName === 'date-night' ? 2 : null),
      state: {
        kind: 'picks',
        participants: 6,
        participantsGuessed: true,
        picks: [
          { ...gameNight, participants: 6 },
          {
            ...friendsNight,
            urlName: 'date-night',
            title: 'דייט נייט',
            participants: 2,
          },
        ],
      },
    });
    expect(
      screen.getByText('2 הבוקסים שהכי מתאימים ל־10 משתתפים · הפירוט למטה'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '1. ערב משחקים, ל־10 משתתפים' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '2. דייט נייט, ל־2 משתתפים' }),
    ).toBeInTheDocument();
    // The shopper changed the guessed count: the guess is no longer news
    expect(screen.queryByText(/לא כתבתם כמה אתם/)).not.toBeInTheDocument();
  });

  it('locks the count while the shown box is made for a set count', () => {
    setup({
      shown: 'date-night',
      participants: 8,
      fixedCount: (urlName) => (urlName === 'date-night' ? 2 : null),
      state: {
        kind: 'picks',
        participants: 8,
        participantsGuessed: false,
        picks: [{ ...gameNight, urlName: 'date-night', participants: 2 }],
      },
    });
    expect(screen.getByRole('button', { name: 'להוסיף משתתף' })).toBeDisabled();
    expect(screen.getByText('2', { selector: 'output' })).toBeInTheDocument();
    expect(
      screen.getByText('הבוקס הזה מיועד ל־2 משתתפים.'),
    ).toBeInTheDocument();
  });
});
