import { type ComponentProps, useEffect, useRef } from 'react';
import { cn } from '../../lib/cn';
import { dialogClass } from './constants';

/** `ref`, `onClose` and `onCancel` are what make it work, so callers can't replace them. */
export type DialogProps = Omit<
  ComponentProps<'dialog'>,
  'open' | 'onCancel' | 'onClose' | 'ref'
> & {
  open: boolean;
  /**
   * Esc closes the dialog through this. Leave it out for a dialog that only
   * its own buttons can close (a question that must be answered).
   */
  onDismiss?: () => void;
};

/**
 * The browser's modal `<dialog>`: the page behind it is inert and focus stays
 * inside, so nothing else can be used until it closes.
 */
export function Dialog({
  open,
  onDismiss,
  className,
  children,
  ...rest
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      {...rest}
      ref={ref}
      className={cn(dialogClass, className)}
      // The browser closes on Esc by itself; the caller decides instead
      onCancel={(event) => {
        event.preventDefault();
        onDismiss?.();
      }}
      // Browsers close a dialog on a repeated Esc even when cancel is
      // prevented; keep the page in step: dismiss it, or reopen a blocking one
      onClose={() => {
        if (!open) return;
        if (onDismiss) onDismiss();
        else ref.current?.showModal();
      }}
    >
      {children}
    </dialog>
  );
}
