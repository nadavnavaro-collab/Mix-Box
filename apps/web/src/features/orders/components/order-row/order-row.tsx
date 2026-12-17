import type { OrderSummary } from '@mixbox/contracts';
import { FULFILLMENT_COPY } from '../../../../components/copy';
import { formatPrice } from '../../../../lib/format-price';
import { routes } from '../../../../lib/routes';
import { TextLink } from '../../../../ui/text-link';
import { ORDERS_COPY } from '../../copy';
import { formatOrderDate } from '../../order-pages';

export type OrderRowProps = { order: OrderSummary };

/** One order in the history, linking to its details. */
export function OrderRow({ order }: OrderRowProps) {
  const copy = ORDERS_COPY;
  return (
    <li className="flex flex-wrap items-center gap-x-5 gap-y-1 py-4">
      <TextLink
        to={routes.order(order.orderNumber)}
        aria-label={copy.list.openLabel(order.orderNumber)}
        className="inline-flex min-h-11 items-center text-lead"
      >
        <span dir="ltr">{order.orderNumber}</span>
      </TextLink>
      <span className="flex min-w-48 flex-1 flex-col text-body">
        <span>{formatOrderDate(order.createdAt)}</span>
        <span className="text-ink-soft">
          {`${copy.list.itemCount(order.itemCount)} · ${FULFILLMENT_COPY.method[order.method]}`}
        </span>
      </span>
      <span className="rounded-full bg-success-soft px-3 py-1 text-caption font-bold text-success">
        {copy.status[order.status]}
      </span>
      <span className="text-lead font-bold">{formatPrice(order.total)}</span>
    </li>
  );
}
