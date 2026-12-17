import type { EventType, Recommendation } from '@mixbox/contracts';

/** What the answer area shows: nothing asked yet, or the recommendation query's state. */
export type RecommendationState =
  | { kind: 'none' }
  | { kind: 'loading' }
  | { kind: 'not-found' }
  | { kind: 'error' }
  | {
      kind: 'ready';
      recommendation: Recommendation;
      eventType: EventType;
      busy: boolean;
    };

export function recommendationState({
  eventType,
  asked,
  isPending,
  isNotFound,
  isError,
  data,
  isPlaceholderData,
}: {
  /** The chosen event among the loaded ones; undefined when unknown. */
  eventType?: EventType;
  /** An event is in the URL. */
  asked: boolean;
  isPending: boolean;
  isNotFound: boolean;
  isError: boolean;
  data?: Recommendation;
  isPlaceholderData: boolean;
}): RecommendationState {
  if (!asked) return { kind: 'none' };
  if (isNotFound || (!isPending && !eventType)) return { kind: 'not-found' };
  if (isError) return { kind: 'error' };
  if (isPending || !data || !eventType) return { kind: 'loading' };
  return {
    kind: 'ready',
    recommendation: data,
    eventType,
    busy: isPlaceholderData,
  };
}
