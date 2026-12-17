import { cva, type VariantProps } from 'class-variance-authority';

/**
 * Red only when something failed; amber when something waits to be fixed
 * or tried again; the soft brand look when only information is missing.
 * Only a danger lifts off the page and nudges as it appears.
 */
export const alertVariants = cva('flex items-start border-2 rounded-alert', {
  variants: {
    tone: {
      danger:
        'border-danger-line bg-danger-wash shadow-alert motion-safe:animate-nudge',
      warning: 'border-warning-line bg-warning-soft',
      info: 'border-line-strong bg-brand-soft',
    },
    /** `sm` sits inside a card or a cart line. */
    size: { md: 'gap-3 px-4 py-3.5', sm: 'gap-2.5 px-3 py-2.5' },
  },
  defaultVariants: { size: 'md' },
});

/** The round, filled mark at the start. */
export const alertIconVariants = cva(
  'grid shrink-0 place-items-center rounded-full text-white',
  {
    variants: {
      tone: {
        danger: 'bg-danger-line',
        warning: 'bg-warning-line',
        info: 'bg-brand',
      },
      size: { md: 'size-8', sm: 'size-6' },
    },
    defaultVariants: { size: 'md' },
  },
);

/** The stroke inside the mark. */
export const alertGlyphVariants = cva('', {
  variants: { size: { md: 'size-4.5', sm: 'size-3.5' } },
  defaultVariants: { size: 'md' },
});

export const alertTitleVariants = cva('font-bold', {
  variants: {
    tone: {
      danger: 'text-danger-ink',
      warning: 'text-warning-ink',
      info: 'text-brand-deep',
    },
    size: { md: 'text-lead', sm: 'text-body' },
  },
  defaultVariants: { size: 'md' },
});

export type AlertTone = NonNullable<VariantProps<typeof alertVariants>['tone']>;

export type AlertSize = NonNullable<VariantProps<typeof alertVariants>['size']>;

/** A failure interrupts the screen reader; the rest wait their turn. */
export const ALERT_ROLE = {
  danger: 'alert',
  warning: 'status',
  info: 'status',
} as const satisfies Record<AlertTone, 'alert' | 'status'>;

/** The mark's strokes, per tone: "!" for danger and warning, "i" for info. */
export const ALERT_ICON_PATH = {
  danger: 'M12 7v6M12 17v.01',
  warning: 'M12 7v6M12 17v.01',
  info: 'M12 11v6M12 7v.01',
} as const satisfies Record<AlertTone, string>;
