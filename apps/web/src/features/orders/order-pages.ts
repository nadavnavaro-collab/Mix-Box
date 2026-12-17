import type { Paginated } from '@mixbox/contracts';

/** Orders per page of the history: a customer reads a few at a time. */
export const ORDERS_PAGE_LIMIT = 10;

// The store is in Israel: an order placed at 01:00 belongs to that day there
const day = new Intl.DateTimeFormat('he-IL', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Asia/Jerusalem',
});

/** "7 בדצמבר 2026" */
export const formatOrderDate = (iso: string): string =>
  day.format(new Date(iso));

/** At least one, so an empty history is "page 1 of 1". */
export const pageCount = ({ limit, total }: Paginated<unknown>['meta']) =>
  Math.max(1, Math.ceil(total / limit));

/** The `?page=` value as a page number; anything else is the first page. */
export function pageFromParam(value: string | undefined): number {
  const page = Number(value);
  return Number.isSafeInteger(page) && page >= 1 ? page : 1;
}
