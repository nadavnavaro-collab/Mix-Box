import {
  type CartView,
  type CheckoutValidateRequest,
  type CheckoutValidateResponse,
  type CreateOrderRequest,
  IDEMPOTENCY_KEY_HEADER,
  type OrderView,
} from '@mixbox/contracts';
import { getJson, postJson, type RequestOptions } from '../../lib/api-client';

export const checkoutApi = {
  /** The cart as the cart page shows it, to say what the customer saw. */
  cart: (options?: RequestOptions) => getJson<CartView>('/cart', options),
  validate: (body: CheckoutValidateRequest) =>
    postJson<CheckoutValidateResponse>('/checkout/validate', body),
  /** 201 for a new order, 200 for the one an earlier try of this key placed. */
  placeOrder: (body: CreateOrderRequest, idempotencyKey: string) =>
    postJson<OrderView>('/orders', body, {
      headers: { [IDEMPOTENCY_KEY_HEADER]: idempotencyKey },
    }),
};
