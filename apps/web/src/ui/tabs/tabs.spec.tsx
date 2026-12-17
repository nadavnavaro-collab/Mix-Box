import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Tabs } from './tabs';

// covers auth-age-gate AC9, T9: the login / register tabs

const TABS = [
  { id: 'login', label: 'התחברות' },
  { id: 'register', label: 'הרשמה' },
] as const;

function Controlled() {
  const [selected, setSelected] = useState<'login' | 'register'>('login');
  return (
    <div dir="rtl">
      <Tabs
        label="חשבון"
        tabs={TABS}
        selected={selected}
        onSelect={setSelected}
      >
        <p>תוכן {selected}</p>
      </Tabs>
    </div>
  );
}

describe('Tabs', () => {
  it('shows the selected tab and labels its panel', () => {
    render(
      <Tabs label="חשבון" tabs={TABS} selected="register" onSelect={vi.fn()}>
        <p>טופס</p>
      </Tabs>,
    );
    expect(screen.getByRole('tablist', { name: 'חשבון' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'הרשמה' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByRole('tab', { name: 'התחברות' })).toHaveAttribute(
      'aria-selected',
      'false',
    );
    expect(screen.getByRole('tabpanel', { name: 'הרשמה' })).toHaveTextContent(
      'טופס',
    );
  });

  it('selects a tab on click', () => {
    const onSelect = vi.fn();
    render(
      <Tabs label="חשבון" tabs={TABS} selected="login" onSelect={onSelect}>
        <p />
      </Tabs>,
    );
    fireEvent.click(screen.getByRole('tab', { name: 'הרשמה' }));
    expect(onSelect).toHaveBeenCalledWith('register');
  });

  it('moves with the arrow keys in reading direction (RTL: left is next) and focuses the new tab', () => {
    render(<Controlled />);
    const login = screen.getByRole('tab', { name: 'התחברות' });
    expect(login).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('tab', { name: 'הרשמה' })).toHaveAttribute(
      'tabindex',
      '-1',
    );

    fireEvent.keyDown(login, { key: 'ArrowLeft' });

    const register = screen.getByRole('tab', { name: 'הרשמה' });
    expect(register).toHaveAttribute('aria-selected', 'true');
    expect(register).toHaveFocus();
    expect(screen.getByRole('tabpanel')).toHaveTextContent('תוכן register');

    fireEvent.keyDown(register, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'התחברות' })).toHaveFocus();
  });

  it('reads the arrows left to right in an LTR page, and ignores other keys', () => {
    const onSelect = vi.fn();
    render(
      <div dir="ltr">
        <Tabs label="account" tabs={TABS} selected="login" onSelect={onSelect}>
          <p />
        </Tabs>
      </div>,
    );
    const login = screen.getByRole('tab', { name: 'התחברות' });
    fireEvent.keyDown(login, { key: 'Enter' });
    expect(onSelect).not.toHaveBeenCalled();
    fireEvent.keyDown(login, { key: 'ArrowRight' });
    expect(onSelect).toHaveBeenCalledWith('register');
  });
});
