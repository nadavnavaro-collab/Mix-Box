import {
  type CartView,
  type CheckoutValidateResponse,
  FulfillmentMethod,
  OrderErrorCode,
  type OrderView,
} from '@mixbox/contracts';
import { useReducer, useRef, useState } from 'react';
import { FULFILLMENT_COPY } from '../../components/copy';
import { routes } from '../../lib/routes';
import { ButtonLink } from '../../ui/button-link';
import { PageState } from '../../ui/page-state';
import { PageTitle } from '../../ui/page-title';
import { checkoutPageState } from './checkout-page-state';
import {
  attemptKeyFor,
  checkoutReducer,
  initialCheckoutState,
} from './checkout-state';
import { CheckoutSteps } from './components/checkout-steps';
import { CheckoutTotals } from './components/checkout-totals';
import { FulfillmentStep } from './components/fulfillment-step';
import { OrderPlaced } from './components/order-placed';
import { PaymentStep } from './components/payment-step';
import { ReviewStep } from './components/review-step';
import { SummaryStep } from './components/summary-step';
import { CHECKOUT_COPY } from './copy';
import {
  type FulfillmentValues,
  prefillFulfillment,
  toCreateOrderRequest,
} from './fulfillment-form';
import { useCheckoutReview, usePlaceOrder } from './hooks';
import { backToReview, orderFailure } from './order-failure';
import { lineName, reviewRows } from './review-lines';

export type CheckoutRouteProps = {
  /** The signed-in customer: the review is kept per customer. */
  customerId: string;
};

const NAMES = {
  customBox: CHECKOUT_COPY.review.customBox,
  hiddenItem: CHECKOUT_COPY.review.hiddenItem,
};

/** How the order is received, in words, for the summary and the confirmation. */
function methodWords(
  order: Pick<OrderView, 'method' | 'address' | 'pickupPoint'>,
) {
  return {
    methodTitle: FULFILLMENT_COPY.method[order.method],
    methodLine: order.address
      ? FULFILLMENT_COPY.addressLine(order.address)
      : (order.pickupPoint ?? ''),
  };
}

/** /checkout: the review, then the steps, then the confirmation. */
export function CheckoutRoute({ customerId }: CheckoutRouteProps) {
  const { cart, review, seen, refresh } = useCheckoutReview(customerId);
  const placeOrder = usePlaceOrder();
  // Kept here: the steps are gone once the cart reads empty
  const [maybePlaced, setMaybePlaced] = useState(false);
  const state = checkoutPageState({
    placed: placeOrder.data,
    cart,
    review,
    seen,
  });
  const copy = CHECKOUT_COPY;

  switch (state.kind) {
    case 'placed':
      return (
        <OrderPlaced
          orderNumber={state.order.orderNumber}
          {...methodWords(state.order)}
        />
      );
    case 'loading':
      return <PageState kind="loading" label={copy.loading} />;
    case 'cart-error':
      return <PageState kind="error" onRetry={() => void cart.refetch()} />;
    case 'review-error':
      return <PageState kind="error" onRetry={() => void review.refetch()} />;
    case 'empty':
      if (maybePlaced) {
        return (
          <>
            <PageTitle title={copy.title} />
            <PageState
              kind="empty"
              title={copy.maybePlaced.title}
              text={copy.maybePlaced.text}
            >
              <ButtonLink to={routes.orders()}>
                {copy.maybePlaced.orders}
              </ButtonLink>
            </PageState>
          </>
        );
      }
      return (
        <>
          <PageTitle title={copy.title} />
          <PageState
            kind="empty"
            title={copy.empty.title}
            text={copy.empty.text}
          >
            <div className="flex flex-wrap justify-center gap-3">
              <ButtonLink to={routes.buildYourBox()}>
                {copy.empty.buildBox}
              </ButtonLink>
              <ButtonLink variant="secondary" to={routes.shop()}>
                {copy.empty.shop}
              </ButtonLink>
            </div>
          </PageState>
        </>
      );
    case 'ready':
      return (
        <CheckoutFlow
          review={state.review}
          shown={state.shown}
          placeOrder={placeOrder}
          refreshReview={refresh}
          onMaybePlaced={() => setMaybePlaced(true)}
        />
      );
  }
}

type StepsProps = {
  review: CheckoutValidateResponse;
  shown: CartView;
  placeOrder: ReturnType<typeof usePlaceOrder>;
  /** After a refusal: check again, keeping this flow and what was typed. */
  refreshReview: () => void;
  /** The cart was empty after a payment that got no answer: that payment probably placed the order. */
  onMaybePlaced: () => void;
};

/** The sentences the review shows: what changed, and what holds checkout back. */
function reviewNotes(review: CheckoutValidateResponse, shown: CartView) {
  const copy = CHECKOUT_COPY.review;
  const nameOf = (id: Parameters<typeof lineName>[1]) =>
    lineName(shown, id, NAMES) ?? lineName(review.cart, id, NAMES) ?? '';
  const changes = review.changes.map((change) => {
    const name = change.id === 'total' ? copy.total : nameOf(change.id);
    return change.now === null
      ? copy.gone(name)
      : copy.priceChanged(name, change.was, change.now);
  });
  const blocked = review.blockers.flatMap((blocker) =>
    blocker.code === 'LINE_ISSUE' ? [nameOf(blocker.id)] : [],
  );
  return { changes, blocked };
}

function CheckoutFlow({
  review,
  shown,
  placeOrder,
  refreshReview,
  onMaybePlaced,
}: StepsProps) {
  const [state, dispatch] = useReducer(checkoutReducer, initialCheckoutState);
  // Prefilled once from the profile; a fresh review never overwrites what was typed
  const [values, setValues] = useState<FulfillmentValues>(() =>
    prefillFulfillment(review.contact),
  );
  const [marketingConsent, setMarketingConsent] = useState(false);
  // A second submit in the same tick, before the button has locked, sends nothing
  const sending = useRef(false);

  const option = review.fulfillment[values.method];
  const failure = state.failure
    ? CHECKOUT_COPY.failure(state.failure)
    : undefined;
  const words = methodWords({
    method: values.method,
    address: values.method === FulfillmentMethod.DELIVERY ? values : null,
    pickupPoint: review.fulfillment.pickupPoint,
  });

  function pay() {
    if (sending.current) return;
    sending.current = true;
    const request = toCreateOrderRequest(values, {
      marketingConsent,
      shownTotal: option.total,
    });
    const sent = JSON.stringify(request);
    const idempotencyKey = attemptKeyFor(state, sent) ?? crypto.randomUUID();
    dispatch({ type: 'pay', key: idempotencyKey, request: sent });
    placeOrder.mutate(
      { request, idempotencyKey },
      {
        onError: (error) => {
          const found = orderFailure(error);
          dispatch({ type: 'failed', failure: found });
          // An earlier payment got no answer and the cart is gone: it was probably placed
          if (
            state.unanswered &&
            found.kind === 'changed' &&
            found.code === OrderErrorCode.CART_EMPTY
          ) {
            onMaybePlaced();
          }
          if (backToReview(found)) refreshReview();
        },
        onSettled: () => {
          sending.current = false;
        },
      },
    );
  }

  function step() {
    switch (state.step) {
      case 'review': {
        const { changes, blocked } = reviewNotes(review, shown);
        return (
          <ReviewStep
            rows={reviewRows(review.cart, NAMES)}
            changes={changes}
            blocked={blocked}
            failure={failure}
            onNext={() => dispatch({ type: 'go', step: 'fulfillment' })}
          />
        );
      }
      case 'fulfillment':
        return (
          <FulfillmentStep
            values={values}
            onChange={setValues}
            preview={review.fulfillment}
            cartTotal={review.cart.totals.finalTotal}
            onNext={() => dispatch({ type: 'go', step: 'summary' })}
          />
        );
      case 'summary':
        return (
          <SummaryStep
            {...words}
            phone={values.phone.trim()}
            marketingConsent={marketingConsent}
            onMarketingConsent={setMarketingConsent}
            onChange={() => dispatch({ type: 'go', step: 'fulfillment' })}
            onNext={() => dispatch({ type: 'go', step: 'payment' })}
          />
        );
      case 'payment':
        return (
          <PaymentStep
            total={option.total}
            pending={placeOrder.isPending}
            failure={failure}
            onPay={pay}
          />
        );
    }
  }

  return (
    <div className="flex flex-col gap-7">
      <CheckoutSteps current={state.step} />
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <div className="min-w-0 flex-1">{step()}</div>
        <CheckoutTotals
          totals={review.cart.totals}
          method={values.method}
          option={option}
        />
      </div>
    </div>
  );
}
