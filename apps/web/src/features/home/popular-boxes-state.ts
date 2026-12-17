import type { BoxSummary } from '@mixbox/contracts';

/** Home shows this many ready-made boxes, in the API's order. */
export const POPULAR_BOX_COUNT = 4;

export type PopularBoxesState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'empty' }
  | { status: 'ready'; boxes: BoxSummary[] };

/** The one state of the popular boxes area. */
export function popularBoxesState({
  isPending,
  isError,
  data,
}: {
  isPending: boolean;
  isError: boolean;
  data?: BoxSummary[];
}): PopularBoxesState {
  if (isError) return { status: 'error' };
  if (isPending || !data) return { status: 'loading' };
  if (data.length === 0) return { status: 'empty' };
  return { status: 'ready', boxes: data.slice(0, POPULAR_BOX_COUNT) };
}
