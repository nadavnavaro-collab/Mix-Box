import { routes, SEARCH_PARAMS } from '../../lib/routes';
import { useSearchParam } from '../../lib/use-search-param';
import { ButtonLink } from '../../ui/button-link';
import { PageState } from '../../ui/page-state';
import { PageTitle } from '../../ui/page-title';
import { OrderPager } from './components/order-pager';
import { OrderRow } from './components/order-row';
import { ORDERS_COPY } from './copy';
import { useOrders } from './hooks';
import { pageCount, pageFromParam } from './order-pages';

export type OrdersRouteProps = {
  /** The signed-in customer: their orders are kept apart from anyone else's. */
  customerId: string;
};

/** /orders: the customer's orders, newest first, a page at a time. */
export function OrdersRoute({ customerId }: OrdersRouteProps) {
  const [pageParam] = useSearchParam(SEARCH_PARAMS.page);
  const page = pageFromParam(pageParam);
  const orders = useOrders(customerId, page);
  const copy = ORDERS_COPY;

  if (orders.isPending) {
    return <PageState kind="loading" label={copy.list.loading} />;
  }
  if (orders.isError) {
    return <PageState kind="error" onRetry={() => void orders.refetch()} />;
  }
  const { data, meta } = orders.data;
  const empty = data.length === 0 && page === 1;
  return (
    <>
      <PageTitle title={copy.list.title} />
      {empty ? (
        <PageState kind="empty" title={copy.empty.title} text={copy.empty.text}>
          <ButtonLink to={routes.shop()}>{copy.empty.shop}</ButtonLink>
        </PageState>
      ) : (
        <>
          <ul
            aria-label={copy.list.title}
            aria-busy={orders.isPlaceholderData}
            className="m-0 flex list-none flex-col divide-y divide-line p-0"
          >
            {data.map((order) => (
              <OrderRow key={order.orderNumber} order={order} />
            ))}
          </ul>
          <OrderPager page={meta.page} count={pageCount(meta)} />
        </>
      )}
    </>
  );
}
