import { routes } from '../../../../lib/routes';
import { TextLink } from '../../../../ui/text-link';
import { ORDERS_COPY } from '../../copy';

export type OrderPagerProps = { page: number; count: number };

/** Previous and next, and where the customer is; only with more than one page. */
export function OrderPager({ page, count }: OrderPagerProps) {
  const copy = ORDERS_COPY.pages;
  if (count <= 1) return null;
  return (
    <nav
      aria-label={copy.label}
      className="flex items-center justify-center gap-6 text-body"
    >
      {page > 1 && (
        <TextLink
          to={routes.orders(page - 1)}
          className="inline-flex min-h-11 items-center"
        >
          {copy.previous}
        </TextLink>
      )}
      <span aria-current="page">{copy.current(page, count)}</span>
      {page < count && (
        <TextLink
          to={routes.orders(page + 1)}
          className="inline-flex min-h-11 items-center"
        >
          {copy.next}
        </TextLink>
      )}
    </nav>
  );
}
