import type { OrderBoxView, OrderItemView, OrderView } from '@mixbox/contracts';
import { useId } from 'react';
import { FULFILLMENT_COPY } from '../../../../components/copy';
import { PriceRow } from '../../../../components/price-row';
import { formatPrice } from '../../../../lib/format-price';
import { formatPhone } from '../../../../lib/phone';
import { ORDERS_COPY } from '../../copy';
import { formatOrderDate } from '../../order-pages';

export type OrderDetailsProps = { order: OrderView };

const copy = ORDERS_COPY.order;

function ItemLines({ items }: { items: OrderItemView[] }) {
  return (
    <ul className="m-0 flex list-none flex-col divide-y divide-line p-0">
      {items.map((item) => (
        <li key={item.id} className="flex items-center gap-3 py-2.5">
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-body font-bold">{item.productName}</span>
            <span className="text-caption text-ink-soft">
              {copy.line(item.sizeLabel, item.quantity)}
            </span>
          </span>
          <span className="text-body font-bold">
            {formatPrice(item.lineTotal)}
          </span>
        </li>
      ))}
    </ul>
  );
}

function OrderBox({ box }: { box: OrderBoxView }) {
  const titleId = useId();
  const title = box.readyMade?.title ?? copy.customBox;
  return (
    <article
      aria-labelledby={titleId}
      className="flex flex-col gap-3 rounded-card border border-line px-5 py-4"
    >
      <div className="flex flex-col gap-0.5">
        <h3 id={titleId} className="m-0 text-heading font-bold">
          {title}
        </h3>
        <span className="text-body text-ink-soft">
          {copy.participants(box.participants)}
        </span>
      </div>
      <ItemLines items={box.items} />
      <PriceRow label={copy.boxRegular} amount={box.regularTotal} />
      {box.discount > 0 && (
        <PriceRow
          label={copy.boxDiscount(box.discountRate)}
          amount={box.discount}
          tone="discount"
        />
      )}
      <PriceRow label={copy.boxFinal} amount={box.finalTotal} />
    </article>
  );
}

/** An order as it was placed, from its own snapshots: the catalog today plays no part. */
export function OrderDetails({ order }: OrderDetailsProps) {
  const { totals, address } = order;
  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
      <div className="flex min-w-0 flex-1 flex-col gap-6">
        <p className="m-0 text-lead text-ink-soft">
          {formatOrderDate(order.createdAt)}
        </p>
        <dl className="m-0 flex flex-col gap-4 rounded-card bg-surface px-5 py-4">
          <div className="flex flex-col gap-0.5">
            <dt className="text-caption text-ink-soft">{copy.method}</dt>
            <dd className="m-0 text-body font-bold">
              {FULFILLMENT_COPY.method[order.method]}
            </dd>
            <dd className="m-0 text-body">
              {address
                ? FULFILLMENT_COPY.addressLine(address)
                : order.pickupPoint}
            </dd>
            {address?.notes && (
              <dd className="m-0 text-body text-ink-soft">
                {copy.notes(address.notes)}
              </dd>
            )}
            {address && (
              <dd className="m-0 text-caption text-ink-soft">
                {copy.addressKept}
              </dd>
            )}
          </div>
          <div className="flex flex-col gap-0.5">
            <dt className="text-caption text-ink-soft">{copy.phone}</dt>
            <dd dir="ltr" className="m-0 self-start text-body font-bold">
              {formatPhone(order.phone)}
            </dd>
          </div>
        </dl>
        {order.boxes.length > 0 && (
          <section
            aria-labelledby="order-boxes"
            className="flex flex-col gap-4"
          >
            <h2 id="order-boxes" className="m-0 text-section font-extrabold">
              {copy.boxes}
            </h2>
            {order.boxes.map((box) => (
              <OrderBox key={box.id} box={box} />
            ))}
          </section>
        )}
        {order.items.length > 0 && (
          <section
            aria-labelledby="order-items"
            className="flex flex-col gap-2"
          >
            <h2 id="order-items" className="m-0 text-section font-extrabold">
              {copy.items}
            </h2>
            <ItemLines items={order.items} />
          </section>
        )}
      </div>
      <aside
        aria-label={copy.totals}
        className="flex flex-col gap-3.5 rounded-hero bg-line p-7 lg:w-80 lg:shrink-0"
      >
        <h2 className="m-0 text-heading font-extrabold">{copy.totals}</h2>
        <PriceRow label={copy.regular} amount={totals.regularTotal} />
        {totals.discount > 0 && (
          <PriceRow
            label={copy.discount}
            amount={totals.discount}
            tone="discount"
          />
        )}
        <PriceRow
          label={copy.fee[order.method]}
          amount={totals.deliveryFee}
          freeText={copy.free}
        />
        <PriceRow label={copy.total} amount={totals.total} tone="final" />
      </aside>
    </div>
  );
}
