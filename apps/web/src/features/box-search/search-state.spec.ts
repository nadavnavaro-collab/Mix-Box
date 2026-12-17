import { describe, expect, it } from 'vitest';
import { ApiError } from '../../lib/api-client';
import { searchState } from './search-state';

const base = { isPending: false, step: 0, error: null, data: undefined };

describe('searchState', () => {
  it('is idle before a search', () => {
    expect(searchState(base)).toEqual({ kind: 'idle' });
  });

  it('is loading while the search runs, on the current step', () => {
    expect(searchState({ ...base, isPending: true, step: 2 })).toEqual({
      kind: 'loading',
      step: 2,
    });
  });

  it('is busy on 429, so the shopper waits a minute', () => {
    expect(searchState({ ...base, error: new ApiError(429) })).toEqual({
      kind: 'busy',
    });
  });

  it.each([new ApiError(503), new ApiError(500), new TypeError('offline')])(
    'is unavailable on %s',
    (error) => {
      expect(searchState({ ...base, error })).toEqual({ kind: 'unavailable' });
    },
  );

  it('passes the answer through', () => {
    expect(searchState({ ...base, data: { kind: 'unclear' } })).toEqual({
      kind: 'unclear',
    });
  });
});
