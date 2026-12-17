import type { BoxSummary, EventType, Recommendation } from '@mixbox/contracts';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BoxContents } from '../../../../components/box-contents';
import { boxHighlights } from '../../../../lib/box-highlights';
import { routes } from '../../../../lib/routes';
import { QUESTIONNAIRE_COPY } from '../../copy';

export type RecommendationCardProps = {
  recommendation: Recommendation;
  eventType: EventType;
  /** A newer answer is loading. */
  busy?: boolean;
  /**
   * The detailed box under the explanation, when the screen decides how it is
   * shown (the editor). Without it the packed box is shown as it is.
   */
  children?: ReactNode;
};

/** Why this box, then the packed box itself, and the other box to consider. */
export function RecommendationCard({
  recommendation: { box, alternative },
  eventType,
  busy = false,
  children,
}: RecommendationCardProps) {
  const copy = QUESTIONNAIRE_COPY;
  return (
    <section aria-labelledby="recommendation" className="flex flex-col gap-6">
      <div className="flex flex-col gap-2 rounded-hero bg-surface p-6">
        <h2 id="recommendation" className="m-0 text-heading font-extrabold">
          {copy.result.title}
        </h2>
        <p className="m-0 text-lead font-semibold text-ink">
          {copy.recommendationSentence(
            box.title,
            box.participants,
            boxHighlights(box),
          )}
        </p>
        <p className="m-0 text-body text-ink-body">{eventType.reason}</p>
        {alternative && (
          <AlternativeOffer
            alternative={alternative}
            participants={box.participants}
            event={eventType.urlName}
          />
        )}
      </div>
      {children ?? <BoxContents box={box} busy={busy} />}
    </section>
  );
}

function AlternativeOffer({
  alternative,
  participants,
  event,
}: {
  alternative: BoxSummary;
  participants: number;
  /** The quick pick's event, kept so the alternative shows on that tab. */
  event: string;
}) {
  return (
    <p className="m-0 flex flex-wrap items-center gap-2 text-body text-ink-body">
      {QUESTIONNAIRE_COPY.result.alternative(alternative.title)}
      <Link
        to={routes.buildYourBox({
          box: alternative.urlName,
          participants,
          event,
        })}
        className="font-bold text-brand no-underline hover:underline"
      >
        {QUESTIONNAIRE_COPY.result.toAlternative}
      </Link>
    </p>
  );
}
