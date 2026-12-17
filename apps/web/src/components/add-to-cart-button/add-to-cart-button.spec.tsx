import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import {
  AddToCartButton,
  type AddToCartButtonProps,
} from './add-to-cart-button';

// covers persistent-cart AC9, T13

const renderButton = (props: Partial<AddToCartButtonProps> = {}) => {
  const onAdd = vi.fn();
  render(
    <MemoryRouter>
      <AddToCartButton status={{ kind: 'idle' }} onAdd={onAdd} {...props} />
    </MemoryRouter>,
  );
  return onAdd;
};

describe('AddToCartButton', () => {
  it('adds on click, with a live region ready for the result', () => {
    const onAdd = renderButton();
    fireEvent.click(screen.getByRole('button', { name: 'הוספה לסל' }));
    expect(onAdd).toHaveBeenCalledOnce();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('is busy and disabled while saving', () => {
    const onAdd = renderButton({ status: { kind: 'pending' } });
    const button = screen.getByRole('button', { name: 'מוסיפים לסל…' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
    fireEvent.click(button);
    expect(onAdd).not.toHaveBeenCalled();
  });

  it('says it was added, with a link to the cart', () => {
    renderButton({ status: { kind: 'done' } });
    expect(screen.getByRole('status')).toHaveTextContent('נוסף לסל');
    expect(screen.getByRole('link', { name: 'לצפייה בסל' })).toHaveAttribute(
      'href',
      '/cart',
    );
    // Another one may be added
    expect(screen.getByRole('button', { name: 'הוספה לסל' })).toBeEnabled();
  });

  it('shows why it failed', () => {
    renderButton({ status: { kind: 'error', message: 'נשארו רק 2 במלאי' } });
    expect(screen.getByRole('status')).toHaveTextContent('נשארו רק 2 במלאי');
  });

  it('is disabled and says so when the size is sold out', () => {
    const onAdd = renderButton({ soldOut: true });
    const button = screen.getByRole('button', { name: 'אזל מהמלאי' });
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(onAdd).not.toHaveBeenCalled();
  });

  it('is disabled when there is nothing to add', () => {
    renderButton({ disabled: true });
    expect(screen.getByRole('button', { name: 'הוספה לסל' })).toBeDisabled();
  });
});
