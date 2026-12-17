import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';
import { Field, fieldControlVariants, type FieldSize } from '../field';

export type TextFieldProps = Omit<ComponentProps<'input'>, 'id'> & {
  label: string;
  /** Why the value was refused: marks the input invalid and describes it. */
  error?: string;
  /** Named apart from the input's own `size` attribute. */
  fieldSize?: FieldSize;
};

/** Every HTML input prop, with the store's label and box; `className` goes on the input. */
export function TextField({
  label,
  error,
  fieldSize,
  required,
  className,
  ...rest
}: TextFieldProps) {
  const invalid = Boolean(error);
  return (
    <Field label={label} error={error} required={required} size={fieldSize}>
      {(id, errorId) => (
        <input
          id={id}
          required={required}
          aria-invalid={invalid || undefined}
          aria-describedby={errorId}
          className={cn(
            fieldControlVariants({ size: fieldSize, invalid }),
            className,
          )}
          {...rest}
        />
      )}
    </Field>
  );
}
