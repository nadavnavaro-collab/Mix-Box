import type { VariantProps } from 'class-variance-authority';
import { type ReactNode, useId } from 'react';
import {
  fieldErrorClass,
  fieldLabelClass,
  fieldLabelVariants,
  fieldStackClass,
  fieldStackVariants,
} from './constants';

export type FieldSize = NonNullable<
  VariantProps<typeof fieldStackVariants>['size']
>;

export type FieldProps = {
  label: string;
  /** Why the value was refused; shown under the control. */
  error?: string;
  /** Adds a star to the label; the control itself says it is required. */
  required?: boolean;
  size?: FieldSize;
  /**
   * Renders the control; give it `id` so the label points at it, and
   * `aria-describedby={errorId}` so its error is read with it.
   */
  children: (id: string, errorId?: string) => ReactNode;
};

/** A label above one form control, tied by id. TextField and SelectField are built on it. */
export function Field({ label, error, required, size, children }: FieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div className={fieldStackVariants({ size })}>
      <span className={fieldLabelVariants({ size, invalid: Boolean(error) })}>
        <label htmlFor={id}>{label}</label>
        {/* The input's `required` tells screen readers; the star is for the eye */}
        {required && <span aria-hidden="true"> *</span>}
      </span>
      {children(id, error ? errorId : undefined)}
      {error && (
        <p id={errorId} className={fieldErrorClass}>
          <ErrorIcon />
          {error}
        </p>
      )}
    </div>
  );
}

/** A circle with "!", for the eye only: the message itself is read. */
function ErrorIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      className="size-4 shrink-0"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v5M12 16.5v.01" />
    </svg>
  );
}

export type FieldGroupProps = {
  label: string;
  /** Renders what the label names (a list of buttons); give it `aria-labelledby={labelId}`. */
  children: (labelId: string) => ReactNode;
};

/** The same label above something that is not a form control, named by `aria-labelledby`. */
export function FieldGroup({ label, children }: FieldGroupProps) {
  const labelId = useId();
  return (
    <div className={fieldStackClass}>
      <span id={labelId} className={fieldLabelClass}>
        {label}
      </span>
      {children(labelId)}
    </div>
  );
}
