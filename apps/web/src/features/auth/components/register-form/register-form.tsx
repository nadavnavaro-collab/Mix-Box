import type { RegisterRequest } from '@mixbox/contracts';
import { useId, useState } from 'react';
import { Button } from '../../../../ui/button';
import { FormErrorSummary } from '../../../../ui/form-error-summary';
import { TextField } from '../../../../ui/text-field';
import type { AuthFailure } from '../../auth-failure';
import { authFormClass, authSubmitClass, ltrInputClass } from '../../constants';
import { AUTH_COPY } from '../../copy';
import { useFormFields } from '../../use-form-fields';
import {
  ADDRESS_FIELDS,
  emptyRegisterValues,
  MAX_LENGTH,
  toRegisterRequest,
  validateRegister,
} from '../../validation';
import { FormAlert } from '../form-alert';
import { ADDRESS_TOGGLE, fieldRowClass } from './constants';

export type RegisterFormProps = {
  pending: boolean;
  failure: AuthFailure | null;
  /** The login tab, offered when the email already has an account. */
  loginHref: string;
  onSubmit: (request: RegisterRequest) => void;
};

/**
 * Sign-up. Unlike the demo there is no 18+ box (the site's own question
 * already asked, AC7), no terms (AC1) and no marketing box (asked at checkout).
 */
export function RegisterForm({
  pending,
  failure,
  loginHref,
  onSubmit,
}: RegisterFormProps) {
  const [addressOpen, setAddressOpen] = useState(false);
  const addressId = useId();
  const {
    formRef,
    onSubmit: submit,
    field,
    summary,
  } = useFormFields({
    initial: emptyRegisterValues,
    validate: validateRegister,
    onValid: (values) => onSubmit(toRegisterRequest(values)),
    // A refused address part must be on screen for its summary link to reach it
    onInvalid: (errors) => {
      if (ADDRESS_FIELDS.some((part) => errors[part])) {
        setAddressOpen(true);
      }
    },
  });
  const toggle = ADDRESS_TOGGLE[addressOpen ? 'open' : 'closed'];

  return (
    <form ref={formRef} noValidate onSubmit={submit} className={authFormClass}>
      <FormErrorSummary {...summary} />
      <div className={fieldRowClass}>
        <TextField
          label={AUTH_COPY.fields.firstName}
          autoComplete="given-name"
          maxLength={MAX_LENGTH.firstName}
          required
          fieldSize="lg"
          {...field('firstName')}
        />
        <TextField
          label={AUTH_COPY.fields.lastName}
          autoComplete="family-name"
          maxLength={MAX_LENGTH.lastName}
          required
          fieldSize="lg"
          {...field('lastName')}
        />
      </div>
      <TextField
        label={AUTH_COPY.fields.email}
        type="email"
        autoComplete="email"
        dir="ltr"
        className={ltrInputClass}
        maxLength={MAX_LENGTH.email}
        required
        fieldSize="lg"
        {...field('email')}
      />
      <div className={fieldRowClass}>
        <TextField
          label={AUTH_COPY.fields.password}
          type="password"
          autoComplete="new-password"
          required
          fieldSize="lg"
          {...field('password')}
        />
        <TextField
          label={AUTH_COPY.fields.confirmPassword}
          type="password"
          autoComplete="new-password"
          required
          fieldSize="lg"
          {...field('confirmPassword')}
        />
      </div>
      <TextField
        label={AUTH_COPY.fields.phone}
        type="tel"
        autoComplete="tel"
        inputMode="tel"
        dir="ltr"
        className={ltrInputClass}
        placeholder={AUTH_COPY.phonePlaceholder}
        fieldSize="lg"
        {...field('phone')}
      />
      <Button
        variant="ghost"
        aria-expanded={addressOpen}
        aria-controls={addressOpen ? addressId : undefined}
        onClick={() => setAddressOpen((open) => !open)}
        className="self-start px-1"
      >
        <span aria-hidden="true">{toggle.symbol} </span>
        {toggle.label}
      </Button>
      {addressOpen && (
        <div
          id={addressId}
          className="grid gap-3 rounded-2xl bg-surface p-4 sm:grid-cols-3"
        >
          <TextField
            label={AUTH_COPY.fields.city}
            autoComplete="address-level2"
            maxLength={MAX_LENGTH.city}
            fieldSize="lg"
            {...field('city')}
          />
          <TextField
            label={AUTH_COPY.fields.street}
            autoComplete="address-line1"
            maxLength={MAX_LENGTH.street}
            fieldSize="lg"
            {...field('street')}
          />
          <TextField
            label={AUTH_COPY.fields.buildingNumber}
            maxLength={MAX_LENGTH.buildingNumber}
            fieldSize="lg"
            {...field('buildingNumber')}
          />
          <p className="col-span-full m-0 text-caption text-ink-soft">
            {AUTH_COPY.address.hint}
          </p>
        </div>
      )}
      <FormAlert failure={failure} loginHref={loginHref} />
      <Button
        type="submit"
        size="lg"
        disabled={pending}
        className={authSubmitClass}
      >
        {pending ? AUTH_COPY.submit.pending : AUTH_COPY.submit.register}
      </Button>
    </form>
  );
}
