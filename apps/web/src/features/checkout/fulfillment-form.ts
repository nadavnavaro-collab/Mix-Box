import {
  APARTMENT_MAX_LENGTH,
  BUILDING_NUMBER_MAX_LENGTH,
  CITY_MAX_LENGTH,
  type CheckoutContact,
  type CreateOrderRequest,
  DELIVERY_NOTES_MAX_LENGTH,
  type DeliveryAddressInput,
  FLOOR_MAX_LENGTH,
  FulfillmentMethod,
  STREET_MAX_LENGTH,
} from '@mixbox/contracts';
import { isPhone } from '../../lib/phone';

/** The fulfillment step as typed. */
export type FulfillmentValues = {
  method: FulfillmentMethod;
  city: string;
  street: string;
  buildingNumber: string;
  apartment: string;
  floor: string;
  notes: string;
  phone: string;
  saveAddress: boolean;
};

export type FulfillmentField = Exclude<
  keyof FulfillmentValues,
  'method' | 'saveAddress'
>;

export type FulfillmentErrorKind = 'required' | 'tooLong' | 'phone';

export type FulfillmentErrors = Partial<
  Record<FulfillmentField, FulfillmentErrorKind>
>;

/** In the order the form shows them: the first one with an error gets focus. */
export const FULFILLMENT_FIELDS = [
  'city',
  'street',
  'buildingNumber',
  'apartment',
  'floor',
  'notes',
  'phone',
] as const satisfies readonly FulfillmentField[];

/** The input size of each field, also its `maxLength`. */
export const FULFILLMENT_MAX_LENGTH = {
  city: CITY_MAX_LENGTH,
  street: STREET_MAX_LENGTH,
  buildingNumber: BUILDING_NUMBER_MAX_LENGTH,
  apartment: APARTMENT_MAX_LENGTH,
  floor: FLOOR_MAX_LENGTH,
  notes: DELIVERY_NOTES_MAX_LENGTH,
} as const;

const REQUIRED_FOR_DELIVERY = ['city', 'street', 'buildingNumber'] as const;
const OPTIONAL_FOR_DELIVERY = ['apartment', 'floor', 'notes'] as const;

/** Pickup is the default; saving the address is never ticked for the customer. */
export const emptyFulfillment: FulfillmentValues = {
  method: FulfillmentMethod.PICKUP,
  city: '',
  street: '',
  buildingNumber: '',
  apartment: '',
  floor: '',
  notes: '',
  phone: '',
  saveAddress: false,
};

/** The profile's phone and address, to start from. */
export function prefillFulfillment({
  phone,
  address,
}: CheckoutContact): FulfillmentValues {
  return {
    ...emptyFulfillment,
    phone: phone ?? '',
    city: address?.city ?? '',
    street: address?.street ?? '',
    buildingNumber: address?.buildingNumber ?? '',
  };
}

function tooLong(value: string, max: number): FulfillmentErrorKind | undefined {
  return value.trim().length > max ? 'tooLong' : undefined;
}

/**
 * The server's rules, so the customer sees a mistake before paying. The
 * address counts only for delivery: pickup ignores whatever was typed.
 */
export function validateFulfillment(
  values: FulfillmentValues,
): FulfillmentErrors {
  const errors: FulfillmentErrors = {};
  if (values.method === FulfillmentMethod.DELIVERY) {
    for (const field of REQUIRED_FOR_DELIVERY) {
      errors[field] =
        values[field].trim() === ''
          ? 'required'
          : tooLong(values[field], FULFILLMENT_MAX_LENGTH[field]);
    }
    for (const field of OPTIONAL_FOR_DELIVERY) {
      errors[field] = tooLong(values[field], FULFILLMENT_MAX_LENGTH[field]);
    }
  }
  if (values.phone.trim() === '') errors.phone = 'required';
  else if (!isPhone(values.phone)) errors.phone = 'phone';
  return Object.fromEntries(
    Object.entries(errors).filter(([, kind]) => kind !== undefined),
  );
}

function deliveryAddress(values: FulfillmentValues): DeliveryAddressInput {
  const address: DeliveryAddressInput = {
    city: values.city.trim(),
    street: values.street.trim(),
    buildingNumber: values.buildingNumber.trim(),
  };
  for (const field of OPTIONAL_FOR_DELIVERY) {
    const value = values[field].trim();
    if (value) address[field] = value;
  }
  return address;
}

/**
 * The order request: an address only with delivery (the API refuses one with
 * pickup), and saving it only with delivery, where the checkbox is shown.
 */
export function toCreateOrderRequest(
  values: FulfillmentValues,
  {
    marketingConsent,
    shownTotal,
  }: { marketingConsent: boolean; shownTotal: number },
): CreateOrderRequest {
  const delivery = values.method === FulfillmentMethod.DELIVERY;
  return {
    method: values.method,
    ...(delivery ? { address: deliveryAddress(values) } : {}),
    phone: values.phone.trim(),
    saveAddress: delivery && values.saveAddress,
    marketingConsent,
    shownTotal,
  };
}
