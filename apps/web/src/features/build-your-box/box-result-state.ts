import type { BoxDetail } from '@mixbox/contracts';

/** What the result area shows: nothing picked yet, or the box query's state. */
export type BoxResultState =
  | { kind: 'none' }
  | { kind: 'loading' }
  | { kind: 'not-found' }
  | { kind: 'error' }
  | { kind: 'ready'; box: BoxDetail; busy: boolean };

export function boxResultState({
  picked,
  isPending,
  isNotFound,
  isError,
  data,
  isPlaceholderData,
}: {
  picked: boolean;
  isPending: boolean;
  isNotFound: boolean;
  isError: boolean;
  data?: BoxDetail;
  isPlaceholderData: boolean;
}): BoxResultState {
  if (!picked) return { kind: 'none' };
  if (isNotFound) return { kind: 'not-found' };
  if (isError) return { kind: 'error' };
  if (isPending || !data) return { kind: 'loading' };
  return { kind: 'ready', box: data, busy: isPlaceholderData };
}
