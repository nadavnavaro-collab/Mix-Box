import { Alert } from '../../../../ui/alert';
import { TextLink } from '../../../../ui/text-link';
import type { AuthFailure } from '../../auth-failure';
import { AUTH_COPY } from '../../copy';

export type FormAlertProps = {
  failure: AuthFailure | null;
  /** Where "log in" goes when the email is taken (the login tab). */
  loginHref?: string;
};

/** The server's refusal above the submit button: what happened, and what to do. */
export function FormAlert({ failure, loginHref }: FormAlertProps) {
  if (!failure) return null;
  const offerLogin = failure === 'email-taken' && loginHref;
  return (
    <Alert
      tone="danger"
      {...AUTH_COPY.failures[failure]}
      action={
        offerLogin && (
          <TextLink to={loginHref} className="text-danger-ink">
            {AUTH_COPY.emailTakenLink}
          </TextLink>
        )
      }
    />
  );
}
