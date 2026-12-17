import { type ChangeEvent, type FormEvent, useRef, useState } from 'react';
import { focusField } from '../../lib/focus-field';
import type { InvalidField } from '../../ui/form-error-summary';
import { AUTH_COPY } from './copy';
import type { AuthField, FieldErrors } from './validation';

type Values = Partial<Record<AuthField, string>>;

export type UseFormFieldsOptions<V extends Values> = {
  initial: V;
  validate: (values: V) => FieldErrors<V>;
  onValid: (values: V) => void;
  /** Runs when a submit finds errors, e.g. to open a collapsed section the summary links into. */
  onInvalid?: (errors: FieldErrors<V>) => void;
};

/**
 * A form's values and errors. Submitting checks every field, shows each
 * error under its field and sums them up above the form (in the order of
 * `initial`), where the summary takes focus; editing a field clears its
 * error.
 */
export function useFormFields<V extends Values>({
  initial,
  validate,
  onValid,
  onInvalid,
}: UseFormFieldsOptions<V>) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<FieldErrors<V>>({});
  // Each failed submit shows the summary again, even with the same errors
  const [failedSubmits, setFailedSubmits] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  // Every auth form's fields are auth fields, in the order they show
  const names = Object.keys(initial) as (keyof V & AuthField)[];

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = validate(values);
    setErrors(found);
    if (!names.some((name) => found[name])) {
      onValid(values);
      return;
    }
    onInvalid?.(found);
    setFailedSubmits((count) => count + 1);
  }

  /** Spread on a TextField: name, value, change handler and the error text. */
  function field(name: keyof V & AuthField) {
    const kind = errors[name];
    return {
      name,
      value: values[name],
      error: kind && AUTH_COPY.fieldError(name, kind),
      onChange: (event: ChangeEvent<HTMLInputElement>) => {
        const { value } = event.target;
        setValues((current) => ({ ...current, [name]: value }));
        setErrors((current) => ({ ...current, [name]: undefined }));
      },
    };
  }

  /** Spread on a FormErrorSummary. */
  const summary = {
    fields: names
      .filter((name) => errors[name])
      .map((name): InvalidField => ({ name, label: AUTH_COPY.fields[name] })),
    onPick: (name: string) => focusField(formRef.current, name),
    showKey: failedSubmits,
  };

  return { formRef, values, onSubmit, field, summary };
}
