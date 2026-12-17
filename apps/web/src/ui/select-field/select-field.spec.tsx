import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SelectField } from './select-field';

const OPTIONS = [
  { value: '', label: 'לפי קטגוריה' },
  { value: 'name', label: 'לפי שם' },
];

describe('SelectField', () => {
  it('shows the options and the current value', () => {
    render(
      <SelectField
        label="מיון"
        value="name"
        onChange={vi.fn()}
        options={OPTIONS}
      />,
    );
    expect(screen.getByRole('combobox', { name: 'מיון' })).toHaveValue('name');
    expect(screen.getAllByRole('option')).toHaveLength(2);
  });

  it('reports the chosen value', () => {
    const onChange = vi.fn();
    render(
      <SelectField
        label="מיון"
        value=""
        onChange={onChange}
        options={OPTIONS}
      />,
    );
    fireEvent.change(screen.getByRole('combobox', { name: 'מיון' }), {
      target: { value: 'name' },
    });
    expect(onChange).toHaveBeenCalledWith('name');
  });

  it('passes select props through', () => {
    render(
      <SelectField
        label="מיון"
        value=""
        onChange={vi.fn()}
        options={OPTIONS}
        disabled
      />,
    );
    expect(screen.getByRole('combobox')).toBeDisabled();
  });
});
