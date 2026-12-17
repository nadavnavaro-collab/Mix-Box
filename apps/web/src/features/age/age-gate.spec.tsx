import type { AgeStatus } from '@mixbox/contracts';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderWithAgeApi } from '../../testing/age-api';
import { viewerScoped } from '../../lib/query-keys';
import { AgeGate } from './age-gate';

const CATALOG = 'הקטלוג';
const QUESTION = 'האם אתם בני 18 ומעלה?';

const gate = (
  age: AgeStatus,
  options?: Parameters<typeof renderWithAgeApi>[2],
) =>
  renderWithAgeApi(
    age,
    <AgeGate>
      <p>{CATALOG}</p>
    </AgeGate>,
    options,
  );

describe('AgeGate', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('asks on top of the catalog until the visitor answers', async () => {
    gate('unknown');
    expect(
      await screen.findByRole('dialog', { name: QUESTION }),
    ).toBeInTheDocument();
    // Shown dimmed behind the modal; the browser makes it inert
    expect(screen.getByText(CATALOG)).toBeInTheDocument();
  });

  it.each([
    ['כן, אני בן/בת 18 ומעלה', true],
    ['לא', false],
  ])(
    'closes after "%s" and refreshes everything that depends on the viewer',
    async (button, adult) => {
      const { saved, invalidate } = gate('unknown');
      fireEvent.click(await screen.findByRole('button', { name: button }));

      await waitFor(() =>
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
      );
      expect(screen.getByText(CATALOG)).toBeInTheDocument();
      expect(saved()).toEqual([['/api/age-declaration', { adult }]]);
      expect(invalidate).toHaveBeenCalledWith({ queryKey: viewerScoped });
    },
  );

  it('keeps asking, with an error, when the answer can not be saved', async () => {
    gate('unknown', { saveFails: true });
    fireEvent.click(await screen.findByRole('button', { name: 'לא' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'לא הצלחנו לשמור. נסו שוב.',
    );
    expect(screen.getByRole('dialog', { name: QUESTION })).toBeInTheDocument();
  });

  it.each<AgeStatus>(['adult', 'minor'])(
    'does not ask again once answered (%s)',
    async (age) => {
      const { fetchMock } = gate(age);
      await waitFor(() => expect(fetchMock).toHaveBeenCalled());
      expect(screen.getByText(CATALOG)).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    },
  );

  it('opens the catalog without asking when the answer can not be read', async () => {
    const { fetchMock } = gate('unknown', { statusFails: true });
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(screen.getByText(CATALOG)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
