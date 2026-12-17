import {
  type AddressInput,
  BUILDING_NUMBER_MAX_LENGTH,
  CITY_MAX_LENGTH,
  EMAIL_MAX_LENGTH,
  NAME_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  type RegisterRequest,
  STREET_MAX_LENGTH,
} from '@mixbox/contracts';
import {
  plainToInstance,
  Transform,
  type TransformFnParams,
} from 'class-transformer';
import {
  IsEmail,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  registerDecorator,
  ValidateNested,
  type ValidationArguments,
} from 'class-validator';
import { trim, trimLower } from './normalize';

const ADDRESS_FIELDS = ['city', 'street', 'buildingNumber'] as const;

/** What the customer may type: `05X-XXXXXXX` or `0X-XXXXXXX`, the dash optional. */
const PHONE_INPUT = /^(05\d|0[23489])-?(\d{7})$/;
/** What is stored: digits only, 10 for a mobile, 9 for a landline. */
export const PHONE_DIGITS = /^(05\d{8}|0[23489]\d{7})$/;

/** A valid phone becomes digits only; an empty one is none; anything else is left to fail. */
export function normalizePhone({ value }: TransformFnParams): unknown {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  if (trimmed === '') return undefined;
  const match = PHONE_INPUT.exec(trimmed);
  return match ? `${match[1]}${match[2]}` : trimmed;
}

/**
 * Trims the three fields, an empty one counts as missing, and an address
 * with none of them is no address. Anything that isn't an object is left
 * for the validators to refuse.
 */
function normalizeAddress({ value }: TransformFnParams): unknown {
  if (value === null || value === undefined) return undefined;
  if (typeof value !== 'object' || Array.isArray(value)) return value;
  const plain: Record<string, unknown> = { ...value };
  for (const field of ADDRESS_FIELDS) {
    const text = plain[field];
    if (typeof text === 'string') {
      plain[field] = text.trim() === '' ? undefined : text.trim();
    }
  }
  const empty =
    Object.keys(plain).every((key) =>
      (ADDRESS_FIELDS as readonly string[]).includes(key),
    ) && ADDRESS_FIELDS.every((field) => plain[field] === undefined);
  return empty ? undefined : plainToInstance(AddressDto, plain);
}

/** `@AllOrNone()`: the address is city, street and building number together, or none of them. */
function AllOrNone() {
  return (object: object, propertyName: string) =>
    registerDecorator({
      name: 'allOrNone',
      target: object.constructor,
      propertyName,
      options: {
        message: `${propertyName} must have city, street and building number, or none of them`,
      },
      validator: {
        validate(value: unknown) {
          if (value === undefined || value === null) return true;
          if (typeof value !== 'object') return false;
          const given = ADDRESS_FIELDS.filter(
            (field) => (value as Record<string, unknown>)[field] !== undefined,
          ).length;
          return given === 0 || given === ADDRESS_FIELDS.length;
        },
      },
    });
}

/** `@SameAs('password')`: never stored, only compared. */
function SameAs(property: string) {
  return (object: object, propertyName: string) =>
    registerDecorator({
      name: 'sameAs',
      target: object.constructor,
      propertyName,
      constraints: [property],
      options: { message: `${propertyName} must match ${property}` },
      validator: {
        validate(value: unknown, args: ValidationArguments) {
          const other = (args.object as Record<string, unknown>)[
            args.constraints[0] as string
          ];
          return typeof value === 'string' && value === other;
        },
      },
    });
}

/** Each field's own rule; whether all three are there is `@AllOrNone()` on the parent. */
export class AddressDto implements AddressInput {
  @IsOptional()
  @IsString()
  @Length(1, CITY_MAX_LENGTH)
  city!: string;

  @IsOptional()
  @IsString()
  @Length(1, STREET_MAX_LENGTH)
  street!: string;

  @IsOptional()
  @IsString()
  @Length(1, BUILDING_NUMBER_MAX_LENGTH)
  buildingNumber!: string;
}

/**
 * POST /api/auth/register, per the spec's "Validation rules". No terms,
 * no age and no role: an unknown field is a 400 (the global pipe).
 */
export class RegisterDto implements RegisterRequest {
  @Transform(trim)
  @IsString()
  @Length(1, NAME_MAX_LENGTH)
  firstName!: string;

  @Transform(trim)
  @IsString()
  @Length(1, NAME_MAX_LENGTH)
  lastName!: string;

  @Transform(trimLower)
  @IsEmail()
  @MaxLength(EMAIL_MAX_LENGTH)
  email!: string;

  /** Never trimmed: a space is part of the password. */
  @IsString()
  @Length(PASSWORD_MIN_LENGTH, PASSWORD_MAX_LENGTH)
  password!: string;

  @IsString()
  @SameAs('password')
  confirmPassword!: string;

  @Transform(normalizePhone)
  @IsOptional()
  @Matches(PHONE_DIGITS, { message: 'phone must be an Israeli phone number' })
  phone?: string;

  @Transform(normalizeAddress)
  @IsOptional()
  @ValidateNested()
  @AllOrNone()
  address?: AddressDto;
}
