import type { VariantProps } from 'class-variance-authority';
import type { ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import { cn } from '../../lib/cn';
import { buttonVariants } from '../button/constants';

export type ButtonLinkProps = {
  /** An app path; with a hash (`/#how`), Layout scrolls to that section. */
  to: string;
  children: ReactNode;
  className?: string;
  'aria-label'?: string;
} & Pick<LinkProps, 'onClick' | 'onKeyDown'> &
  VariantProps<typeof buttonVariants>;

/** A router link that looks like the store's button. */
export function ButtonLink({
  to,
  variant,
  size,
  className,
  ...rest
}: ButtonLinkProps) {
  return (
    <Link
      to={to}
      className={cn(
        buttonVariants({ variant, size }),
        'inline-flex items-center justify-center gap-2.5 no-underline',
        className,
      )}
      {...rest}
    />
  );
}
