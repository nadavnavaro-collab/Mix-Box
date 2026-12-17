import {
  BUILDING_NUMBER_MAX_LENGTH,
  CITY_MAX_LENGTH,
  EMAIL_MAX_LENGTH,
  type LoginRequest,
  NAME_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  type RegisterRequest,
  STREET_MAX_LENGTH,
} from '@mixbox/contracts';
import { isPhone } from '../../lib/phone';

/**
 * The spec's "Validation rules", mirrored from the server DTOs so the
 * customer sees a mistake before sending. The server still decides.
 */
export type FieldErrorKind =
  | 'required'
  | 'tooLong'
  | 'email'
  | 'passwordTooShort'
  | 'passwordTooLong'
  | 'mismatch'
  | 'phone'
  | 'addressIncomplete';

/** The register form as typed: every field a string, the address flat. */
export type RegisterValues = {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  confirmPassword: string;
  phone: string;
  city: string;
  street: string;
  buildingNumber: string;
};

/** Every field an auth form has (login's are a subset). */
export type AuthField = keyof RegisterValues;

/** The login form as typed (a type, not the contract interface, so it is a string record). */
export type LoginValues = { email: string; password: string };

export type FieldErrors<V> = Partial<Record<keyof V, FieldErrorKind>>;

export const emptyLoginValues: LoginValues = { email: '', password: '' };

export const emptyRegisterValues: RegisterValues = {
  firstName: '',
  lastName: '',
  email: '',
  password: '',
  confirmPassword: '',
  phone: '',
  city: '',
  street: '',
  buildingNumber: '',
};

export const ADDRESS_FIELDS = ['city', 'street', 'buildingNumber'] as const;

/** The input size of each field, also its `maxLength`. */
export const MAX_LENGTH = {
  firstName: NAME_MAX_LENGTH,
  lastName: NAME_MAX_LENGTH,
  email: EMAIL_MAX_LENGTH,
  password: PASSWORD_MAX_LENGTH,
  confirmPassword: PASSWORD_MAX_LENGTH,
  city: CITY_MAX_LENGTH,
  street: STREET_MAX_LENGTH,
  buildingNumber: BUILDING_NUMBER_MAX_LENGTH,
} as const;

// The server runs a full email check; this one catches the typos
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function text(value: string, max: number): FieldErrorKind | undefined {
  const trimmed = value.trim();
  if (trimmed === '') return 'required';
  if (trimmed.length > max) return 'tooLong';
  return undefined;
}

function email(value: string): FieldErrorKind | undefined {
  return (
    text(value, EMAIL_MAX_LENGTH) ??
    (EMAIL.test(value.trim()) ? undefined : 'email')
  );
}

/** Passwords are never trimmed: a space is part of the password. */
function newPassword(value: string): FieldErrorKind | undefined {
  if (value === '') return 'required';
  if (value.length < PASSWORD_MIN_LENGTH) return 'passwordTooShort';
  if (value.length > PASSWORD_MAX_LENGTH) return 'passwordTooLong';
  return undefined;
}

/** Drops the fields without an error, so `{}` means valid. */
function only<V>(
  errors: Record<keyof V, FieldErrorKind | undefined>,
): FieldErrors<V> {
  return Object.fromEntries(
    Object.entries(errors).filter(([, kind]) => kind !== undefined),
  ) as FieldErrors<V>;
}

export function validateLogin(values: LoginValues): FieldErrors<LoginValues> {
  let password: FieldErrorKind | undefined;
  if (values.password === '') password = 'required';
  else if (values.password.length > PASSWORD_MAX_LENGTH)
    password = 'passwordTooLong';
  return only<LoginValues>({ email: email(values.email), password });
}

function confirmPassword(values: RegisterValues): FieldErrorKind | undefined {
  if (values.confirmPassword === '') return 'required';
  return values.confirmPassword === values.password ? undefined : 'mismatch';
}

function phone(value: string): FieldErrorKind | undefined {
  const trimmed = value.trim();
  return trimmed === '' || isPhone(trimmed) ? undefined : 'phone';
}

/** All three or none: a missing part is marked only when another part is given. */
function addressPart(
  values: RegisterValues,
  field: (typeof ADDRESS_FIELDS)[number],
): FieldErrorKind | undefined {
  const anyGiven = ADDRESS_FIELDS.some((part) => values[part].trim() !== '');
  if (!anyGiven) return undefined;
  const kind = text(values[field], MAX_LENGTH[field]);
  return kind === 'required' ? 'addressIncomplete' : kind;
}

export function validateRegister(
  values: RegisterValues,
): FieldErrors<RegisterValues> {
  return only<RegisterValues>({
    firstName: text(values.firstName, NAME_MAX_LENGTH),
    lastName: text(values.lastName, NAME_MAX_LENGTH),
    email: email(values.email),
    password: newPassword(values.password),
    confirmPassword: confirmPassword(values),
    phone: phone(values.phone),
    city: addressPart(values, 'city'),
    street: addressPart(values, 'street'),
    buildingNumber: addressPart(values, 'buildingNumber'),
  });
}

export function toLoginRequest(values: LoginValues): LoginRequest {
  return { email: values.email.trim(), password: values.password };
}

/** What the API takes: trimmed text, and no phone or address when left empty. */
export function toRegisterRequest(values: RegisterValues): RegisterRequest {
  const request: RegisterRequest = {
    firstName: values.firstName.trim(),
    lastName: values.lastName.trim(),
    email: values.email.trim(),
    password: values.password,
    confirmPassword: values.confirmPassword,
  };
  const phoneNumber = values.phone.trim();
  if (phoneNumber) request.phone = phoneNumber;
  const [city, street, buildingNumber] = ADDRESS_FIELDS.map((part) =>
    values[part].trim(),
  );
  if (city || street || buildingNumber) {
    request.address = { city, street, buildingNumber };
  }
  return request;
}
