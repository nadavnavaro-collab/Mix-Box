import { createHash } from 'node:crypto';
import { type CreateOrderRequest, FulfillmentMethod } from '@mixbox/contracts';

/**
 * The SHA-256 (hex) of an order request as validated, normalized so that one
 * order is one hash: a fixed field order, unticked boxes as `false` whether
 * sent or not, and an empty optional address field as `null`. Stored on the
 * order, so a replay of its Idempotency-Key with another body is caught.
 */
export function requestHash(request: CreateOrderRequest): string {
  const address =
    request.method === FulfillmentMethod.DELIVERY && request.address
      ? {
          city: request.address.city,
          street: request.address.street,
          buildingNumber: request.address.buildingNumber,
          apartment: request.address.apartment ?? null,
          floor: request.address.floor ?? null,
          notes: request.address.notes ?? null,
        }
      : null;
  const normalized = {
    method: request.method,
    address,
    phone: request.phone,
    saveAddress: request.saveAddress === true,
    marketingConsent: request.marketingConsent === true,
    shownTotal: request.shownTotal,
  };
  return createHash('sha256').update(JSON.stringify(normalized)).digest('hex');
}
