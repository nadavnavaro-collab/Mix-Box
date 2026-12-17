import type { CartView } from '@mixbox/contracts';
import {
  type QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { cartApi } from './api';
import { cartKeys } from './query-keys';

export function useCart() {
  return useQuery({
    queryKey: cartKeys.cart(),
    queryFn: ({ signal }) => cartApi.read({ signal }),
  });
}

/** Query clients whose cart writes overlapped since they were last all settled. */
const overlapped = new WeakSet<QueryClient>();

/**
 * A write answers the whole cart, priced now: it replaces the cached one
 * instead of a refetch. A read still on its way is cancelled first, so an
 * older answer can't land after the write's. Writes that overlap may be
 * answered out of order, so none of their answers is trusted: when the last
 * of them settles, the cart is read again.
 */
function useCartWrite<T>(write: (variables: T) => Promise<CartView>) {
  const queryClient = useQueryClient();
  // Counts this write too: it is pending until its callbacks have run
  const othersInFlight = () =>
    queryClient.isMutating({ mutationKey: cartKeys.writes() }) > 1;
  return useMutation({
    mutationKey: cartKeys.writes(),
    mutationFn: write,
    onMutate: () => queryClient.cancelQueries({ queryKey: cartKeys.cart() }),
    onSuccess: (cart) => {
      if (othersInFlight()) overlapped.add(queryClient);
      else if (!overlapped.has(queryClient)) {
        queryClient.setQueryData(cartKeys.cart(), cart);
      }
    },
    onSettled: () => {
      if (othersInFlight()) {
        overlapped.add(queryClient);
        return;
      }
      if (!overlapped.delete(queryClient)) return;
      return queryClient.invalidateQueries({ queryKey: cartKeys.cart() });
    },
  });
}

export const useAddItem = () => useCartWrite(cartApi.addItem);
export const useAddBox = () => useCartWrite(cartApi.addBox);
export const useSetQuantity = () =>
  useCartWrite(({ id, quantity }: { id: number; quantity: number }) =>
    cartApi.setQuantity(id, { quantity }),
  );
export const useRemoveItem = () => useCartWrite(cartApi.removeItem);
export const useRemoveBox = () => useCartWrite(cartApi.removeBox);

/**
 * The changes /cart makes, with one result: the last change's refusal shows
 * until the next change, whichever it is.
 */
export function useCartEdits() {
  const setQuantity = useSetQuantity();
  const removeItem = useRemoveItem();
  const removeBox = useRemoveBox();
  const writes = [setQuantity, removeItem, removeBox];
  const resetOthers = (kept: (typeof writes)[number]) =>
    writes.filter((write) => write !== kept).forEach((write) => write.reset());
  return {
    setQuantity: (id: number, quantity: number) => {
      resetOthers(setQuantity);
      setQuantity.mutate({ id, quantity });
    },
    removeItem: (id: number) => {
      resetOthers(removeItem);
      removeItem.mutate(id);
    },
    removeBox: (id: number) => {
      resetOthers(removeBox);
      removeBox.mutate(id);
    },
    pending: writes.some((write) => write.isPending),
    error: writes.find((write) => write.error)?.error ?? null,
  };
}
