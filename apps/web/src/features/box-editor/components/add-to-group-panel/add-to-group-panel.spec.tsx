import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { cola, tonic } from '../../../../testing/catalog-fixtures';
import {
  AddToGroupPanel,
  type AddToGroupPanelProps,
} from './add-to-group-panel';

const setup = (props: Partial<AddToGroupPanelProps> = {}) => {
  const onAdd = vi.fn();
  const onClose = vi.fn();
  render(
    <MemoryRouter>
      <AddToGroupPanel
        groupLabel="שתייה"
        products={[cola, tonic]}
        shopHref="/shop?category=soft-drinks"
        onAdd={onAdd}
        onClose={onClose}
        {...props}
      />
    </MemoryRouter>,
  );
  return { onAdd, onClose };
};

describe('AddToGroupPanel', () => {
  it('lists the group products with their default size and price', () => {
    setup();
    expect(
      screen.getByRole('region', { name: 'הוספת שתייה' }),
    ).toBeInTheDocument();
    expect(screen.getByText('עוד שתייה שאפשר להוסיף')).toBeInTheDocument();
    const region = screen.getByRole('region', { name: 'הוספת שתייה' });
    expect(region).toHaveTextContent('קולה · 1.5 ל׳');
    expect(region).toHaveTextContent('8.90');
    expect(region).toHaveTextContent('9.90');
  });

  it('adds a product in its default size', () => {
    const { onAdd } = setup();
    fireEvent.click(
      screen.getByRole('button', { name: 'להוסיף קולה 1.5 ל׳ לבוקס' }),
    );
    expect(onAdd).toHaveBeenCalledWith(1);
  });

  it('says when everything available is already in the box', () => {
    setup({ products: [] });
    expect(
      screen.getByText('כל המוצרים הזמינים בקבוצה כבר בבוקס.'),
    ).toBeInTheDocument();
  });

  // covers QA bug: "all already in the box" flashed before the products loaded
  it('says the products are loading, not that none remain, until they arrive', () => {
    setup({ products: undefined });
    const region = screen.getByRole('region', { name: 'הוספת שתייה' });
    expect(within(region).getByRole('status')).toHaveTextContent(
      'טוענים מוצרים…',
    );
    expect(
      screen.queryByText('כל המוצרים הזמינים בקבוצה כבר בבוקס.'),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'לקטלוג המלא' }),
    ).toBeInTheDocument();
  });

  it('links to the shop on the group and closes', () => {
    const { onClose } = setup();
    expect(screen.getByRole('link', { name: 'לקטלוג המלא' })).toHaveAttribute(
      'href',
      '/shop?category=soft-drinks',
    );
    fireEvent.click(screen.getByRole('button', { name: 'סגירה' }));
    expect(onClose).toHaveBeenCalledOnce();
  });
});
