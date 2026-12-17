import { type KeyboardEvent, type ReactNode, useId } from 'react';
import { NEXT_KEY, PREVIOUS_KEY, tabListClass, tabVariants } from './constants';

export type Tab<T extends string> = { id: T; label: string };

export type TabsProps<T extends string> = {
  /** Names the tab list for screen readers. */
  label: string;
  tabs: readonly Tab<T>[];
  selected: T;
  onSelect: (id: T) => void;
  /** The selected tab's panel. */
  children: ReactNode;
};

const direction = (element: HTMLElement) =>
  element.closest('[dir]')?.getAttribute('dir') === 'ltr' ? 'ltr' : 'rtl';

/**
 * WAI-ARIA tabs: one tab in the Tab order, the arrows move between them and
 * select at once (they only swap a panel, nothing is saved).
 */
export function Tabs<T extends string>({
  label,
  tabs,
  selected,
  onSelect,
  children,
}: TabsProps<T>) {
  const baseId = useId();
  const tabId = (id: T) => `${baseId}-tab-${id}`;
  const panelId = `${baseId}-panel`;

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const dir = direction(event.currentTarget);
    const index = tabs.findIndex((tab) => tab.id === selected);
    const steps: Record<string, number> = {
      [NEXT_KEY[dir]]: 1,
      [PREVIOUS_KEY[dir]]: -1,
    };
    const step = steps[event.key];
    if (step === undefined) return;
    event.preventDefault();
    const next = tabs[(index + step + tabs.length) % tabs.length];
    if (!next) return;
    onSelect(next.id);
    document.getElementById(tabId(next.id))?.focus();
  }

  return (
    <div className="flex flex-col gap-5">
      <div role="tablist" aria-label={label} className={tabListClass}>
        {tabs.map((tab) => {
          const isSelected = tab.id === selected;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={tabId(tab.id)}
              aria-selected={isSelected}
              aria-controls={panelId}
              tabIndex={isSelected ? 0 : -1}
              className={tabVariants({ selected: isSelected })}
              onClick={() => onSelect(tab.id)}
              onKeyDown={onKeyDown}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      <div role="tabpanel" id={panelId} aria-labelledby={tabId(selected)}>
        {children}
      </div>
    </div>
  );
}
