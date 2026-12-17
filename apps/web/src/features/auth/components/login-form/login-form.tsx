import { EMAIL_MAX_LENGTH, type LoginRequest } from '@mixbox/contracts';
import { Button } from '../../../../ui/button';
import { FormErrorSummary } from '../../../../ui/form-error-summary';
import { TextField } from '../../../../ui/text-field';
import type { AuthFailure } from '../../auth-failure';
import { AUTH_COPY } from '../../copy';
import { useFormFields } from '../../use-form-fields';
import {
  emptyLoginValues,
  toLoginRequest,
  validateLogin,
} from '../../validation';
import { FormAlert } from '../form-alert';
import { authFormClass, authSubmitClass, ltrInputClass } from '../../constants';

export type LoginFormProps = {
  pending: boolean;
  failure: AuthFailure | null;
  onSubmit: (request: LoginRequest) => void;
};

export function LoginForm({ pending, failure, onSubmit }: LoginFormProps) {
  const {
    formRef,
    onSubmit: submit,
    field,
    summary,
  } = useFormFields({
    initial: emptyLoginValues,
    validate: validateLogin,
    onValid: (values) => onSubmit(toLoginRequest(values)),
  });

  return (
    <form ref={formRef} noValidate onSubmit={submit} className={authFormClass}>
      <FormErrorSummary {...summary} />
      <TextField
        label={AUTH_COPY.fields.email}
        type="email"
        autoComplete="email"
        dir="ltr"
        className={ltrInputClass}
        fieldSize="lg"
        maxLength={EMAIL_MAX_LENGTH}
        {...field('email')}
      />
      <TextField
        label={AUTH_COPY.fields.password}
        type="password"
        autoComplete="current-password"
        fieldSize="lg"
        {...field('password')}
      />
      <FormAlert failure={failure} />
      <Button
        type="submit"
        size="lg"
        disabled={pending}
        className={authSubmitClass}
      >
        {pending ? AUTH_COPY.submit.pending : AUTH_COPY.submit.login}
      </Button>
    </form>
  );
}
