import type { BoxSearchPick } from '@mixbox/contracts';
import { useId } from 'react';
import { Badge } from '../../../../ui/badge';
import { BOX_SEARCH_COPY } from '../../copy';
import { pickVariants } from './constants';

export type SearchPicksProps = {
  picks: BoxSearchPick[];
  participants: number;
  /** No count in the text: the default was used. */
  participantsGuessed: boolean;
  /** The count a pick is packed for: its set count, or the shopper's. */
  countFor: (pick: BoxSearchPick) => number;
  /** The pick on screen below, if any. */
  shown?: string;
  onPick: (pick: BoxSearchPick) => void;
};

/** Up to three boxes, best first, each with our own title and description. */
export function SearchPicks({
  picks,
  participants,
  participantsGuessed,
  countFor,
  shown,
  onPick,
}: SearchPicksProps) {
  const copy = BOX_SEARCH_COPY;
  const bestMatchId = useId();
  // With one pick, "the best" says nothing
  const namesBest = picks.length > 1;
  return (
    <div className="flex flex-col gap-3">
      <span className="text-body font-bold">
        {copy.picksTitle(picks.length, participants)}
      </span>
      {participantsGuessed && (
        <span className="text-caption text-ink-body">
          {copy.guessed(participants)}
        </span>
      )}
      <div className="grid gap-3 sm:grid-cols-3">
        {picks.map((pick, index) => {
          const best = namesBest && index === 0;
          return (
            <button
              key={pick.urlName}
              type="button"
              aria-pressed={pick.urlName === shown}
              aria-label={copy.pickLabel(index + 1, pick.title, countFor(pick))}
              aria-describedby={best ? bestMatchId : undefined}
              onClick={() => onPick(pick)}
              className={pickVariants({ shown: pick.urlName === shown })}
            >
              <span className="flex w-full items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="flex size-7 items-center justify-center rounded-full bg-brand text-caption font-bold text-white"
                  >
                    {index + 1}
                  </span>
                  <img
                    src={pick.imagePath}
                    alt=""
                    className="h-10 w-14 object-contain"
                  />
                </span>
                {best && (
                  <Badge id={bestMatchId} tone="brand">
                    {copy.bestMatch}
                  </Badge>
                )}
              </span>
              <span className="text-lead font-extrabold">{pick.title}</span>
              <span className="text-caption text-ink-body">
                {pick.description}
              </span>
              <span className="text-caption font-bold text-brand">
                {copy.pickFor(countFor(pick))}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
