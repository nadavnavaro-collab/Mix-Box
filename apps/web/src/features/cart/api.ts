import type {
  AddCartItemRequest,
  CartBoxRequest,
  CartView,
  SetCartItemQuantityRequest,
} from '@mixbox/contracts';
import {
  deleteJson,
  getJson,
  patchJson,
  postJson,
  type RequestOptions,
} from '../../lib/api-client';

/** Every cart endpoint answers the whole cart, priced now. */
export const cartApi = {
  read: (options?: RequestOptions) => getJson<CartView>('/cart', options),
  addItem: (body: AddCartItemRequest) =>
    postJson<CartView>('/cart/items', body),
  setQuantity: (id: number, body: SetCartItemQuantityRequest) =>
    patchJson<CartView>(`/cart/items/${id}`, body),
  removeItem: (id: number) => deleteJson<CartView>(`/cart/items/${id}`),
  addBox: (body: CartBoxRequest) => postJson<CartView>('/cart/boxes', body),
  removeBox: (id: number) => deleteJson<CartView>(`/cart/boxes/${id}`),
};
