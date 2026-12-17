import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';
import { checkboxInputClass, checkboxLabelClass } from './constants';

export type CheckboxProps = Omit<
  ComponentProps<'input'>,
  'type' | 'checked' | 'onChange'
> & {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
};

/**
 * Every HTML input prop, with the label wrapped around the box so both toggle
 * it. `className` goes on the label, the element that sits in the layout.
 */
export function Checkbox({
  label,
  checked,
  onChange,
  className,
  ...rest
}: CheckboxProps) {
  return (
    <label className={cn(checkboxLabelClass, className)}>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className={checkboxInputClass}
        {...rest}
      />
      {label}
    </label>
  );
}
