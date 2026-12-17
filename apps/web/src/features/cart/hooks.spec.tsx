import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  type ApiReply,
  createTestQueryClient,
  ok,
  stubAuthApi,
  withQueryClient,
} from '../../testing/auth-api';
import { cartWith, emptyCart, looseCola } from '../../testing/cart-fixtures';
import {
  useAddBox,
  useAddItem,
  useCart,
  useCartEdits,
  useRemoveBox,
  useRemoveItem,
  useSetQuantity,
} from './hooks';
import { cartKeys } from './query-keys';

// covers persistent-cart AC9, T12: every write answers the whole cart, which
// replaces the cached one without a second request

function setup() {
  const client = createTestQueryClient();
  return { client, wrapper: withQueryClient(client) };
}

describe('cart hooks', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('useCart reads GET /api/cart', async () => {
    stubAuthApi({ 'GET /api/cart': ok(cartWith()) });
    const { wrapper } = setup();

    const { result } = renderHook(() => useCart(), { wrapper });

    await waitFor(() => expect(result.current.data).toEqual(cartWith()));
  });

  /** Runs a write against a cached empty cart; the route answers a full one. */
  async function write<T>(
    useHook: () => { mutateAsync: (variables: T) => Promise<unknown> },
    variables: T,
    route: string,
  ) {
    const answer = cartWith({ items: [looseCola({ quantity: 4 })] });
    const api = stubAuthApi({ [route]: ok(answer) });
    const { client, wrapper } = setup();
    client.setQueryData(cartKeys.cart(), emptyCart);

    const { result } = renderHook(useHook, { wrapper });
    await act(() => result.current.mutateAsync(variables));

    // The answer replaces the cache; no second request
    expect(client.getQueryData(cartKeys.cart())).toEqual(answer);
    expect(api.callsTo('GET /api/cart')).toHaveLength(0);
    return api.sent(route);
  }

  it('useAddItem posts the size and caches the cart it answers', async () => {
    const sent = await write(
      useAddItem,
      { variantId: 3, quantity: 1 },
      'POST /api/cart/items',
    );
    expect(sent).toEqual([{ variantId: 3, quantity: 1 }]);
  });

  it('useAddBox posts the box and caches the cart it answers', async () => {
    const box = {
      boxUrlName: 'pre-game',
      participants: 4,
      lines: [{ variantId: 9, packages: 2 }],
    };
    const sent = await write(useAddBox, box, 'POST /api/cart/boxes');
    expect(sent).toEqual([box]);
  });

  it("useSetQuantity patches the line's quantity and caches the cart it answers", async () => {
    const sent = await write(
      useSetQuantity,
      { id: 11, quantity: 4 },
      'PATCH /api/cart/items/11',
    );
    expect(sent).toEqual([{ quantity: 4 }]);
  });

  it.each([
    ['useRemoveItem', () => useRemoveItem(), 'DELETE /api/cart/items/11'],
    ['useRemoveBox', () => useRemoveBox(), 'DELETE /api/cart/boxes/11'],
  ] as const)(
    '%s deletes the line and caches the cart it answers',
    async (_, useHook, route) => {
      const api = stubAuthApi({ [route]: ok(emptyCart) });
      const { client, wrapper } = setup();
      client.setQueryData(cartKeys.cart(), cartWith());

      const { result } = renderHook(useHook, { wrapper });
      await act(() => result.current.mutateAsync(11));

      expect(api.callsTo(route)).toHaveLength(1);
      expect(client.getQueryData(cartKeys.cart())).toEqual(emptyCart);
    },
  );

  it('keeps the cached cart when a write is refused', async () => {
    stubAuthApi({
      'POST /api/cart/items': {
        status: 409,
        body: {
          statusCode: 409,
          code: 'STOCK_EXCEEDED',
          message: '',
          variantId: 3,
          available: 2,
        },
      },
    });
    const { client, wrapper } = setup();
    client.setQueryData(cartKeys.cart(), cartWith());

    const { result } = renderHook(() => useAddItem(), { wrapper });
    await act(() =>
      result.current
        .mutateAsync({ variantId: 3, quantity: 5 })
        .catch(() => undefined),
    );

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(client.getQueryData(cartKeys.cart())).toEqual(cartWith());
  });

  // covers T14: the /cart page shows the last change's refusal only
  it('useCartEdits reports the last failed change, cleared by the next one', async () => {
    stubAuthApi({
      'PATCH /api/cart/items/11': {
        status: 409,
        body: {
          statusCode: 409,
          code: 'STOCK_EXCEEDED',
          message: '',
          variantId: 3,
          available: 2,
        },
      },
      'DELETE /api/cart/boxes/21': ok(emptyCart),
    });
    const { wrapper } = setup();
    const { result } = renderHook(() => useCartEdits(), { wrapper });

    act(() => result.current.setQuantity(11, 9));
    await waitFor(() => expect(result.current.error).not.toBeNull());

    act(() => result.current.removeBox(21));
    await waitFor(() => expect(result.current.pending).toBe(false));
    expect(result.current.error).toBeNull();
  });

  // covers persistent-cart AC9 — review: answers of overlapping writes can
  // arrive out of order, so none of them is trusted; the cart is read again
  it('reads the cart again after overlapping writes instead of trusting an out-of-order answer', async () => {
    const replies: ((reply: ApiReply) => void)[] = [];
    const fresh = cartWith({ items: [looseCola({ quantity: 3 })] });
    const api = stubAuthApi({
      'GET /api/cart': ok(fresh),
      'POST /api/cart/items': () =>
        new Promise<ApiReply>((resolve) => replies.push(resolve)),
    });
    const { client, wrapper } = setup();
    const { result } = renderHook(
      () => ({ cart: useCart(), first: useAddItem(), second: useAddItem() }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.cart.data).toEqual(fresh));
    const readsBefore = api.callsTo('GET /api/cart').length;

    act(() => {
      result.current.first.mutate({ variantId: 3, quantity: 1 });
      result.current.second.mutate({ variantId: 3, quantity: 1 });
    });
    await waitFor(() => expect(replies).toHaveLength(2));
    // The later write is answered first, then the earlier one's stale answer
    await act(async () =>
      replies[1](ok(cartWith({ items: [looseCola({ quantity: 3 })] }))),
    );
    await act(async () =>
      replies[0](ok(cartWith({ items: [looseCola({ quantity: 2 })] }))),
    );

    await waitFor(() => expect(client.isMutating()).toBe(0));
    await waitFor(() =>
      expect(api.callsTo('GET /api/cart').length).toBeGreaterThan(readsBefore),
    );
    await waitFor(() =>
      expect(client.getQueryData(cartKeys.cart())).toEqual(fresh),
    );
    expect(client.getQueryState(cartKeys.cart())?.isInvalidated).toBe(false);
  });
});
