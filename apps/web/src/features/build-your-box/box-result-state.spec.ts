import { describe, expect, it } from 'vitest';
import { preGameFor } from '../../testing/box-fixtures';
import { boxResultState } from './box-result-state';

describe('boxResultState', () => {
  const base = {
    picked: true,
    isPending: false,
    isNotFound: false,
    isError: false,
    isPlaceholderData: false,
  };

  it('shows nothing before a box is picked', () => {
    expect(boxResultState({ ...base, picked: false, isPending: true })).toEqual(
      {
        kind: 'none',
      },
    );
  });

  it('tells a 404 from other errors', () => {
    expect(
      boxResultState({ ...base, isError: true, isNotFound: true }).kind,
    ).toBe('not-found');
    expect(boxResultState({ ...base, isError: true }).kind).toBe('error');
  });

  it('is busy while the last answer stands in for a new count', () => {
    const box = preGameFor(7);
    expect(boxResultState({ ...base, isPending: true }).kind).toBe('loading');
    expect(
      boxResultState({ ...base, data: box, isPlaceholderData: true }),
    ).toEqual({
      kind: 'ready',
      box,
      busy: true,
    });
  });
});
