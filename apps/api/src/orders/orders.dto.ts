import {
  APARTMENT_MAX_LENGTH,
  BUILDING_NUMBER_MAX_LENGTH,
  CITY_MAX_LENGTH,
  type CreateOrderRequest,
  DELIVERY_NOTES_MAX_LENGTH,
  type DeliveryAddressInput,
  FLOOR_MAX_LENGTH,
  FULFILLMENT_METHODS,
  FulfillmentMethod,
  MAX_PAGE_LIMIT,
  type PageQuery,
  STREET_MAX_LENGTH,
} from '@mixbox/contracts';
import { Transform, type TransformFnParams, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDefined,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  registerDecorator,
  ValidateIf,
  ValidateNested,
  type ValidationArguments,
} from 'class-validator';
import { normalizePhone, PHONE_DIGITS } from '../auth/dto/register.dto';
import { trim } from '../auth/dto/normalize';

/** An optional field left empty is no value. */
const trimToNone = ({ value }: TransformFnParams): unknown => {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
};

export class DeliveryAddressDto implements DeliveryAddressInput {
  @Transform(trim)
  @IsString()
  @Length(1, CITY_MAX_LENGTH)
  city!: string;

  @Transform(trim)
  @IsString()
  @Length(1, STREET_MAX_LENGTH)
  street!: string;

  @Transform(trim)
  @IsString()
  @Length(1, BUILDING_NUMBER_MAX_LENGTH)
  buildingNumber!: string;

  @Transform(trimToNone)
  @IsOptional()
  @IsString()
  @Length(1, APARTMENT_MAX_LENGTH)
  apartment?: string;

  @Transform(trimToNone)
  @IsOptional()
  @IsString()
  @Length(1, FLOOR_MAX_LENGTH)
  floor?: string;

  @Transform(trimToNone)
  @IsOptional()
  @IsString()
  @Length(1, DELIVERY_NOTES_MAX_LENGTH)
  notes?: string;
}

/**
 * `@NotForPickup()`: what only a delivery needs (the address, saving it),
 * sent with self-pickup, is a mistake. `false` is no value: an unticked
 * "save the address" box.
 */
function NotForPickup() {
  return (object: object, propertyName: string) =>
    registerDecorator({
      name: 'notForPickup',
      target: object.constructor,
      propertyName,
      options: { message: `${propertyName} is only for delivery` },
      validator: {
        validate: (value: unknown, args?: ValidationArguments) =>
          value === false ||
          (args?.object as CreateOrderDto).method !== FulfillmentMethod.PICKUP,
      },
    });
}

/** No card field: the payment is simulated in the browser and never sent. */
export class CreateOrderDto implements CreateOrderRequest {
  @IsIn(FULFILLMENT_METHODS)
  method!: FulfillmentMethod;

  // Checked for a delivery, and when sent at all (refused with pickup)
  @ValidateIf(
    (dto: CreateOrderDto) =>
      dto.method === FulfillmentMethod.DELIVERY || dto.address !== undefined,
  )
  @IsDefined({ message: 'address is required for delivery' })
  @IsObject()
  @NotForPickup()
  @ValidateNested()
  @Type(() => DeliveryAddressDto)
  address?: DeliveryAddressDto;

  @Transform(normalizePhone)
  @Matches(PHONE_DIGITS, { message: 'phone must be an Israeli phone number' })
  phone!: string;

  // The profile takes a delivery's address and phone; pickup has neither to save
  @IsOptional()
  @IsBoolean()
  @NotForPickup()
  saveAddress?: boolean;

  @IsOptional()
  @IsBoolean()
  marketingConsent?: boolean;

  @IsInt()
  @Min(0)
  shownTotal!: number;
}

/**
 * `/api/orders/:orderNumber`. Only the length is checked here: a number that
 * isn't one is a 404 like any order that isn't the caller's.
 */
export class OrderParamsDto {
  @IsString()
  @MaxLength(20)
  orderNumber!: string;
}

/** Far past any customer's history: an offset this large is only a cost. */
export const ORDER_HISTORY_MAX_PAGE = 10_000;

/** `GET /api/orders?page=&limit=`: the catalog's paging, with a last page. */
export class OrderHistoryQueryDto implements PageQuery {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(ORDER_HISTORY_MAX_PAGE)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_PAGE_LIMIT)
  limit?: number;
}
