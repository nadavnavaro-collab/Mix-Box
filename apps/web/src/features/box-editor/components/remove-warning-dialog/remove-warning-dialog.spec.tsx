import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { RemoveWarningDialog } from './remove-warning-dialog';

describe('RemoveWarningDialog', () => {
  it('names the group and the discount it would cancel', () => {
    render(
      <RemoveWarningDialog
        open
        group="GAMES"
        percent={12}
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    expect(
      screen.getByRole('heading', {
        name: 'הסרת המשחק האחרון תבטל את ההנחה של 12% על הבוקס',
      }),
    ).toBeInTheDocument();
  });

  it('removes on confirm and keeps on cancel', () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(
      <RemoveWarningDialog
        open
        group="ESSENTIALS"
        percent={15}
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'להשאיר בבוקס' }));
    fireEvent.click(screen.getByRole('button', { name: 'להסיר בכל זאת' }));
    expect(onCancel).toHaveBeenCalledOnce();
    expect(onConfirm).toHaveBeenCalledOnce();
  });
});
