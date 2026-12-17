import { useParams } from 'react-router-dom';
import { isNotFound } from '../../lib/api-client';
import { routes } from '../../lib/routes';
import { PageState } from '../../ui/page-state';
import { PageTitle } from '../../ui/page-title';
import { TextLink } from '../../ui/text-link';
import { OrderDetails } from './components/order-details';
import { ORDERS_COPY } from './copy';
import { useOrder } from './hooks';

export type OrderRouteProps = {
  /** The signed-in customer: the server answers only their own orders. */
  customerId: string;
};

/** /orders/:orderNumber. Another customer's order is a 404, like one that doesn't exist. */
export function OrderRoute({ customerId }: OrderRouteProps) {
  const { orderNumber = '' } = useParams();
  const order = useOrder(customerId, orderNumber);
  const copy = ORDERS_COPY.order;

  if (order.isPending) return <PageState kind="loading" label={copy.loading} />;
  if (isNotFound(order.error)) {
    return (
      <PageState kind="not-found">
        <TextLink to={routes.orders()}>{copy.back}</TextLink>
      </PageState>
    );
  }
  if (order.isError) {
    return <PageState kind="error" onRetry={() => void order.refetch()} />;
  }
  return (
    <>
      <PageTitle title={copy.title(order.data.orderNumber)} />
      <OrderDetails order={order.data} />
      <TextLink to={routes.orders()} className="self-start">
        {copy.back}
      </TextLink>
    </>
  );
}
