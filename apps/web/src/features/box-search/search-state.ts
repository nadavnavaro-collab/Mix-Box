import type { BoxSearchResult } from '@mixbox/contracts';
import { hasStatus } from '../../lib/api-client';

/** What the tab shows under the text box. */
export type SearchState =
  | { kind: 'idle' }
  /** The search runs; `step` indexes BOX_SEARCH_COPY.steps. */
  | { kind: 'loading'; step: number }
  | { kind: 'unclear' }
  | { kind: 'off-topic' }
  /** Too many searches from here in a short time (429). */
  | { kind: 'busy' }
  /** The model can't answer (503) or the request failed: the quick pick still works. */
  | { kind: 'unavailable' }
  | Extract<BoxSearchResult, { kind: 'picks' }>;

export function searchState({
  isPending,
  step,
  error,
  data,
}: {
  isPending: boolean;
  /** The search step on screen while it runs. */
  step: number;
  error: unknown;
  data?: BoxSearchResult;
}): SearchState {
  if (isPending) return { kind: 'loading', step };
  if (error) {
    return hasStatus(error, 429) ? { kind: 'busy' } : { kind: 'unavailable' };
  }
  return data ?? { kind: 'idle' };
}
