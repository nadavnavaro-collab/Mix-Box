import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Dialog } from './dialog';

const cancel = (dialog: HTMLElement) => {
  // What the browser fires on Esc
  const event = new Event('cancel', { cancelable: true });
  fireEvent(dialog, event);
  return event;
};

describe('Dialog', () => {
  it('opens as a modal and closes when `open` turns false', () => {
    const { rerender } = render(
      <Dialog open aria-label="שאלה">
        תוכן
      </Dialog>,
    );
    expect(screen.getByRole('dialog', { name: 'שאלה' })).toHaveAttribute(
      'open',
    );
    rerender(
      <Dialog open={false} aria-label="שאלה">
        תוכן
      </Dialog>,
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('hands Esc to onDismiss instead of closing by itself', () => {
    const onDismiss = vi.fn();
    render(
      <Dialog open onDismiss={onDismiss} aria-label="שאלה">
        תוכן
      </Dialog>,
    );
    const event = cancel(screen.getByRole('dialog'));
    expect(event.defaultPrevented).toBe(true);
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it('stays open on Esc when it must be answered', () => {
    render(
      <Dialog open aria-label="שאלה">
        תוכן
      </Dialog>,
    );
    cancel(screen.getByRole('dialog'));
    expect(screen.getByRole('dialog')).toHaveAttribute('open');
  });

  it.each([
    ['reopens a dialog that must be answered', undefined],
    ['dismisses one that may be closed', vi.fn()],
  ])('when the browser forces it closed, %s', (_, onDismiss) => {
    render(
      <Dialog open onDismiss={onDismiss} aria-label="שאלה">
        תוכן
      </Dialog>,
    );
    const dialog = screen.getByRole('dialog') as HTMLDialogElement;
    // A repeated Esc: the browser closes it despite preventDefault
    dialog.open = false;
    fireEvent(dialog, new Event('close'));
    if (onDismiss) expect(onDismiss).toHaveBeenCalledOnce();
    else expect(dialog).toHaveAttribute('open');
  });
});
