import { useMutation } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { atLeast } from '../../lib/at-least';
import { boxSearchApi } from './api';
import { SEARCH_MIN_MS, SEARCH_STEP_COUNT, SEARCH_STEP_MS } from './constants';

/**
 * One search per press. A mutation, not a query: the text is sent once and
 * never cached, refetched or kept anywhere after the answer. It stays pending
 * for at least SEARCH_MIN_MS, answer or error, so the steps don't flash by.
 */
export function useBoxSearch() {
  return useMutation({
    mutationFn: (text: string) =>
      atLeast(boxSearchApi.search(text), SEARCH_MIN_MS),
  });
}

/**
 * The search step on screen: the first when a search starts, the next about
 * every SEARCH_STEP_MS, and the last stays current until the answer comes.
 */
export function useSearchStep(searching: boolean): number {
  const [step, setStep] = useState(0);
  const [wasSearching, setWasSearching] = useState(searching);
  // A new search starts again from the first step (set while rendering, so
  // the old step never shows for a frame)
  if (searching !== wasSearching) {
    setWasSearching(searching);
    if (searching) setStep(0);
  }
  useEffect(() => {
    if (!searching) return;
    // Every step's turn is set when the search starts; the last has none to
    // pass to, so it stays current until the answer ends the search
    const turns = Array.from({ length: SEARCH_STEP_COUNT - 1 }, (_, index) =>
      setTimeout(() => setStep(index + 1), SEARCH_STEP_MS * (index + 1)),
    );
    return () => turns.forEach(clearTimeout);
  }, [searching]);
  return step;
}
