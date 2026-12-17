import { useState } from 'react';
import { BoxSearchPanel } from './components/box-search-panel';
import { useBoxSearch, useSearchStep } from './hooks';
import { searchState } from './search-state';

export type BoxSearchProps = {
  /**
   * Open a picked box, packed for its count, as this tab's detailed box (its
   * own place in the URL; the quick pick's box stays as it is).
   */
  showBox: (urlName: string, participants: number) => void;
  /** Back to the quick pick (when the search can't answer). */
  toQuickPick: () => void;
  /** This tab's opened pick, if any. */
  shownBox?: string;
  /** The count the shown box is packed for; another pick keeps it. */
  participants: number;
  /** Repack the shown box for a new count. */
  setParticipants: (count: number) => void;
  /** A box's set count (Date Night), or null when it follows the shopper's. */
  fixedCount: (urlName: string) => number | null;
};

/** The "ספרו לנו במילים" tab: the shopper's words stay in this component only. */
export function BoxSearch({
  showBox,
  toQuickPick,
  shownBox,
  participants,
  setParticipants,
  fixedCount,
}: BoxSearchProps) {
  const [text, setText] = useState('');
  const search = useBoxSearch();
  const step = useSearchStep(search.isPending);
  return (
    <BoxSearchPanel
      text={text}
      onText={setText}
      onSearch={(words) =>
        search.mutate(words.trim(), {
          // The best pick opens below at once ("הפירוט למטה"), for the
          // count the search found; a box made for a set count keeps its own
          onSuccess: (result) => {
            if (result.kind === 'picks') {
              showBox(result.picks[0].urlName, result.participants);
            }
          },
        })
      }
      state={searchState({
        isPending: search.isPending,
        step,
        error: search.error,
        data: search.data,
      })}
      shown={shownBox}
      onPick={(pick) => showBox(pick.urlName, participants)}
      onQuickPick={toQuickPick}
      participants={participants}
      onParticipants={setParticipants}
      fixedCount={fixedCount}
    />
  );
}
