import { routes } from '../../../../lib/routes';
import { ButtonLink } from '../../../../ui/button-link';
import { CHECKOUT_COPY } from '../../copy';

export type OrderPlacedProps = {
  orderNumber: string;
  methodTitle: string;
  methodLine: string;
};

/** The confirmation: the order number, how it is received, and where to go next. */
export function OrderPlaced({
  orderNumber,
  methodTitle,
  methodLine,
}: OrderPlacedProps) {
  const copy = CHECKOUT_COPY.placed;
  return (
    <section
      aria-labelledby="order-placed"
      className="mx-auto flex max-w-xl flex-col items-center gap-5 text-center"
    >
      <span
        aria-hidden="true"
        className="flex size-16 items-center justify-center rounded-full bg-success-soft text-headline text-success"
      >
        ✓
      </span>
      <h1 id="order-placed" className="m-0 text-headline font-extrabold">
        {copy.title}
      </h1>
      <p className="m-0 text-lead">
        {copy.number} <strong dir="ltr">{orderNumber}</strong>
      </p>
      <p className="m-0 flex flex-col text-body">
        <span className="font-bold">{methodTitle}</span>
        <span className="text-ink-soft">{methodLine}</span>
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <ButtonLink to={routes.orders()}>{copy.orders}</ButtonLink>
        <ButtonLink variant="secondary" to={routes.shop()}>
          {copy.shop}
        </ButtonLink>
      </div>
    </section>
  );
}
