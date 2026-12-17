import { describe, expect, it } from 'vitest';
import { boxSummaries } from '../../testing/box-fixtures';
import { popularBoxesState } from './popular-boxes-state';

describe('popularBoxesState', () => {
  it('is loading until the boxes arrive, and an error wins', () => {
    expect(popularBoxesState({ isPending: true, isError: false })).toEqual({
      status: 'loading',
    });
    expect(popularBoxesState({ isPending: false, isError: true })).toEqual({
      status: 'error',
    });
  });

  it('is empty when the API has no boxes', () => {
    expect(
      popularBoxesState({ isPending: false, isError: false, data: [] }),
    ).toEqual({ status: 'empty' });
  });

  it('keeps the first four boxes in the API order', () => {
    const state = popularBoxesState({
      isPending: false,
      isError: false,
      data: boxSummaries,
    });
    expect(state).toEqual({ status: 'ready', boxes: boxSummaries.slice(0, 4) });
  });

  it('shows all of a short list', () => {
    const state = popularBoxesState({
      isPending: false,
      isError: false,
      data: boxSummaries.slice(0, 2),
    });
    expect(state).toEqual({ status: 'ready', boxes: boxSummaries.slice(0, 2) });
  });
});
