import { Link, type LinkProps } from 'react-router-dom';
import { cn } from '../../lib/cn';

/** The inline link style ("back to the shop"), written once. */
export function TextLink({ className, ...props }: LinkProps) {
  return (
    <Link
      className={cn('font-bold text-brand underline', className)}
      {...props}
    />
  );
}
