import { BoxGroup, type BoxDetail, type EventType } from '@mixbox/contracts';
import { BOX_COPY } from '../../../../components/copy';
import { cn } from '../../../../lib/cn';
import { QUESTIONNAIRE_COPY } from '../../copy';
import {
  arrowVariants,
  cardVariants,
  dotVariants,
  GROUP_MARK,
} from './constants';

/** What the active slide's "מה בבוקס" shows: its packed box, or why it can't. */
export type SlidePreview =
  { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; box: BoxDetail };

export type EventCarouselProps = {
  eventTypes: EventType[];
  /** The chosen event; the carousel opens on the first while none is. */
  selected?: string;
  onSelect: (urlName: string) => void;
  /** The shown slide's box, packed for the current count. */
  preview: SlidePreview;
};

/** Step 1: one slide per kind of night, with arrows, dots and a row of cards. */
export function EventCarousel({
  eventTypes,
  selected,
  onSelect,
  preview,
}: EventCarouselProps) {
  const copy = QUESTIONNAIRE_COPY.carousel;
  const count = eventTypes.length;
  const index = Math.max(
    0,
    eventTypes.findIndex((eventType) => eventType.urlName === selected),
  );
  const current = eventTypes[index];
  // In RTL "previous" is on the right, which is the start side
  const step = (by: number) =>
    onSelect(eventTypes[(index + by + count) % count].urlName);

  return (
    <div
      role="region"
      aria-roledescription={copy.roleDescription}
      aria-label={copy.label}
      className="flex flex-col gap-5"
    >
      <div className="relative">
        <article
          aria-roledescription={copy.slideRole}
          aria-label={copy.position(index + 1, count)}
          className="flex flex-wrap items-center gap-4 rounded-hero bg-surface px-6 py-5"
        >
          <div className="flex min-w-0 flex-[1_1_380px] flex-col gap-4">
            <span className="self-start rounded-full bg-white/75 px-3 py-1.5 text-caption font-bold text-brand-deep">
              {copy.position(index + 1, count)}
            </span>
            <h3 className="m-0 text-heading font-extrabold">{current.title}</h3>
            <p
              dir="ltr"
              className="m-0 text-end font-display text-lead font-extrabold text-brand italic"
            >
              {current.box.name}
            </p>
            <p className="m-0 text-body leading-relaxed text-ink-body">
              {current.reason}
            </p>
            <SlideContents preview={preview} />
          </div>
          <div className="flex flex-[1_1_240px] justify-center">
            <img
              src={current.box.imagePath}
              alt=""
              className="block h-auto w-full max-w-44"
            />
          </div>
        </article>
        <button
          type="button"
          aria-label={copy.previous}
          onClick={() => step(-1)}
          className={arrowVariants({ side: 'start' })}
        >
          <span aria-hidden="true">‹</span>
        </button>
        <button
          type="button"
          aria-label={copy.next}
          onClick={() => step(1)}
          className={arrowVariants({ side: 'end' })}
        >
          <span aria-hidden="true">›</span>
        </button>
      </div>

      <div className="flex justify-center gap-2">
        {eventTypes.map((eventType, at) => (
          <button
            key={eventType.urlName}
            type="button"
            aria-label={copy.goTo(eventType.title)}
            aria-current={at === index}
            onClick={() => onSelect(eventType.urlName)}
            className={dotVariants({ active: at === index })}
          />
        ))}
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-3">
        {eventTypes.map((eventType) => {
          const isSelected = eventType.urlName === selected;
          return (
            <button
              key={eventType.urlName}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onSelect(eventType.urlName)}
              className={cardVariants({ selected: isSelected })}
            >
              <img
                src={eventType.box.imagePath}
                alt=""
                className="block h-10 w-full object-contain"
              />
              <span className="text-body font-bold">{eventType.title}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function SlideContents({ preview }: { preview: SlidePreview }) {
  const copy = QUESTIONNAIRE_COPY.carousel;
  switch (preview.kind) {
    case 'loading':
      return <p className="m-0 text-body text-ink-soft">{copy.packing}</p>;
    case 'error':
      return <p className="m-0 text-body text-ink-soft">{copy.unavailable}</p>;
    case 'ready': {
      const items = preview.box.lines.flatMap((line) => line.items);
      return (
        <div className="flex flex-col gap-2.5">
          <span className="text-body font-bold">
            {copy.contents(preview.box.participants)}
          </span>
          <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
            {items.map((item) => (
              <li
                key={item.variant.id}
                className={cn(
                  'inline-flex items-center gap-2 rounded-full border-s-4 bg-white py-1 ps-1.5 pe-3 text-body shadow-sm',
                  GROUP_MARK[item.group].edge,
                )}
              >
                <img
                  src={item.image?.path ?? preview.box.imagePath}
                  alt=""
                  className="size-6 rounded-full object-contain"
                />
                {copy.chip(item.productName, item.packages)}
              </li>
            ))}
          </ul>
          <ul
            aria-label={copy.legend}
            className="m-0 flex list-none flex-wrap gap-3.5 p-0 text-caption text-ink-body"
          >
            {Object.values(BoxGroup).map((group) => (
              <li key={group} className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className={cn('size-2.5 rounded-full', GROUP_MARK[group].dot)}
                />
                {BOX_COPY.groups[group]}
              </li>
            ))}
          </ul>
        </div>
      );
    }
  }
}
