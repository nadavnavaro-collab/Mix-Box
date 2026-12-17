import type { ReactNode } from 'react';
import type { BuildTab } from '../../../../lib/routes';
import { QUESTIONNAIRE_COPY } from '../../copy';
import { tabVariants } from './constants';

export type BuildTabsProps = {
  tab: BuildTab;
  onTab: (tab: BuildTab) => void;
  /** The quick pick's panel. */
  pick: ReactNode;
  /** The free-text search's panel, which `app/` passes in. */
  ai: ReactNode;
};

const TABS = ['pick', 'ai'] as const satisfies readonly BuildTab[];

/** The two ways to start, "בחירה מהירה" and "ספרו לנו במילים", and the chosen one's panel. */
export function BuildTabs({ tab: current, onTab, pick, ai }: BuildTabsProps) {
  const copy = QUESTIONNAIRE_COPY.tabs;
  return (
    <>
      <div
        role="tablist"
        aria-label={copy.label}
        className="mx-auto grid w-full max-w-3xl grid-cols-2 gap-3"
      >
        {TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            id={`tab-${tab}`}
            aria-controls={`panel-${tab}`}
            aria-selected={current === tab}
            onClick={() => onTab(tab)}
            className={tabVariants({ selected: current === tab })}
          >
            <span className="text-lead font-extrabold">{copy[tab].title}</span>
            <span className="text-caption text-ink-body">{copy[tab].text}</span>
          </button>
        ))}
      </div>
      {/* Both panels stay mounted, so each keeps its text and results while
          the other tab is open */}
      {TABS.map((tab) => (
        <div
          key={tab}
          role="tabpanel"
          id={`panel-${tab}`}
          aria-labelledby={`tab-${tab}`}
          hidden={current !== tab}
          className="flex flex-col gap-8"
        >
          {tab === 'pick' ? pick : ai}
        </div>
      ))}
    </>
  );
}
