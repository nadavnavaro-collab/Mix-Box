import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  endSession,
  getAccessToken,
  onSessionEnded,
  setAccessToken,
} from './access-token';

// covers auth-age-gate AC3, AC9, T8
describe('access token', () => {
  afterEach(() => setAccessToken(null));

  it('is kept in memory, never in web storage', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    setAccessToken('jwt-1');
    expect(getAccessToken()).toBe('jwt-1');
    expect(setItem).not.toHaveBeenCalled();
    expect(localStorage).toHaveLength(0);
    expect(sessionStorage).toHaveLength(0);
    setItem.mockRestore();
  });

  it('starts empty', () => {
    expect(getAccessToken()).toBeNull();
  });

  it('endSession clears the token and tells every listener', () => {
    const first = vi.fn();
    const second = vi.fn();
    onSessionEnded(first);
    const stop = onSessionEnded(second);
    stop();
    setAccessToken('jwt-1');

    endSession();

    expect(getAccessToken()).toBeNull();
    expect(first).toHaveBeenCalledOnce();
    expect(second).not.toHaveBeenCalled();
  });
});
