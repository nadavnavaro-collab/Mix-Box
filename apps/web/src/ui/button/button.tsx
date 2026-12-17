import type { VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';
import { buttonVariants } from './constants';

/** Every HTML button prop, `ref` included (React 19 passes it as a prop). */
export type ButtonProps = ComponentProps<'button'> &
  VariantProps<typeof buttonVariants>;

/** The store's one button. */
export function Button({
  variant,
  size,
  className,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      {...rest}
    />
  );
}
