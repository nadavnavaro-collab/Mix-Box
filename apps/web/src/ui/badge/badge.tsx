import type { VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';
import { badgeVariants } from './constants';

export type BadgeProps = ComponentProps<'span'> &
  Required<VariantProps<typeof badgeVariants>>;

export function Badge({ tone, className, ...rest }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone }), className)} {...rest} />;
}
