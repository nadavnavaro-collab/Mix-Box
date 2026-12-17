import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BuildTabs } from './build-tabs';

describe('BuildTabs', () => {
  it('shows the chosen tab and its panel', () => {
    render(
      <BuildTabs
        tab="ai"
        onTab={vi.fn()}
        pick={<p>בחירה</p>}
        ai={<p>חיפוש</p>}
      />,
    );
    expect(
      screen.getByRole('tab', { name: /ספרו לנו במילים/ }),
    ).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('חיפוש');
    expect(screen.getByText('בחירה')).not.toBeVisible();
  });

  it('switches tabs', () => {
    const onTab = vi.fn();
    render(<BuildTabs tab="pick" onTab={onTab} pick={null} ai={null} />);
    fireEvent.click(screen.getByRole('tab', { name: /ספרו לנו במילים/ }));
    fireEvent.click(screen.getByRole('tab', { name: /בחירה מהירה/ }));
    expect(onTab.mock.calls).toEqual([['ai'], ['pick']]);
  });
});
