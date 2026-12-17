import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';
import { Field, fieldControlClass } from '../field';

export type SelectOption<V extends string> = { value: V; label: string };

export type SelectFieldProps<V extends string> = Omit<
  ComponentProps<'select'>,
  'id' | 'value' | 'onChange' | 'children'
> & {
  label: string;
  options: SelectOption<V>[];
  value: V;
  onChange: (value: V) => void;
};

/** A labelled native select (the browser's own picker, so it works on every phone); `className` goes on the select. */
export function SelectField<V extends string>({
  label,
  options,
  value,
  onChange,
  className,
  ...rest
}: SelectFieldProps<V>) {
  return (
    <Field label={label}>
      {(id) => (
        <select
          id={id}
          value={value}
          // Only `options` values can be picked, so the value is one of V
          onChange={(event) => onChange(event.target.value as V)}
          className={cn(fieldControlClass, className)}
          {...rest}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}
