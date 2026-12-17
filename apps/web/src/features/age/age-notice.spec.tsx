import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithAgeApi } from '../../testing/age-api';
import { AgeNotice } from './age-notice';

const SHOP_NOTICE = 'משקאות אלכוהוליים מוסתרים, כי ציינתם שאתם מתחת לגיל 18.';
const QUESTION = 'האם אתם בני 18 ומעלה?';

const openQuestion = async () => {
  fireEvent.click(
    await screen.findByRole('button', { name: 'שינוי הצהרת גיל' }),
  );
  return screen.getByRole('dialog', { name: QUESTION });
};

describe('AgeNotice', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('after a "no", explains why alcohol is hidden; a "yes" removes it', async () => {
    const { saved } = renderWithAgeApi('minor', <AgeNotice variant="shop" />);
    expect(await screen.findByText(SHOP_NOTICE)).toBeInTheDocument();

    const dialog = await openQuestion();
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'כן, אני בן/בת 18 ומעלה' }),
    );
    await waitFor(() =>
      expect(saved()).toEqual([['/api/age-declaration', { adult: true }]]),
    );
    await waitFor(() =>
      expect(screen.queryByText(SHOP_NOTICE)).not.toBeInTheDocument(),
    );
  });

  it('closes the question after answering "no" again', async () => {
    renderWithAgeApi('minor', <AgeNotice variant="shop" />);
    const dialog = await openQuestion();
    fireEvent.click(within(dialog).getByRole('button', { name: 'לא' }));

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(screen.getByText(SHOP_NOTICE)).toBeInTheDocument();
  });

  it('closes the question on Esc without answering', async () => {
    const { saved } = renderWithAgeApi('minor', <AgeNotice variant="shop" />);
    const dialog = await openQuestion();
    fireEvent(dialog, new Event('cancel', { cancelable: true }));

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    expect(saved()).toEqual([]);
  });

  it('explains the not-found case in its own words', async () => {
    renderWithAgeApi('minor', <AgeNotice variant="not-found" />);
    expect(
      await screen.findByText(/מחפשים משקה אלכוהולי\?/),
    ).toBeInTheDocument();
  });

  it('shows nothing to an adult', async () => {
    const { fetchMock } = renderWithAgeApi(
      'adult',
      <AgeNotice variant="shop" />,
    );
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
