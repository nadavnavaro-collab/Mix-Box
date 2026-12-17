import type { ReactNode } from 'react';
import { HOME_ANCHORS, routes } from '../../../../lib/routes';
import { PageState } from '../../../../ui/page-state';
import { TextLink } from '../../../../ui/text-link';
import { boxTile, sectionTitle } from '../../constants';
import { HOME_COPY } from '../../copy';
import type { PopularBoxesState } from '../../popular-boxes-state';
import { BoxCard } from '../box-card';

export type PopularBoxesProps = {
  state: PopularBoxesState;
  onRetry: () => void;
  /** What follows the cards inside the section (the category chips). */
  children?: ReactNode;
};

const TITLE_ID = 'popular-title';

/** The ready-made boxes, straight from the API. */
export function PopularBoxes({ state, onRetry, children }: PopularBoxesProps) {
  return (
    <section
      id={HOME_ANCHORS.popular}
      aria-labelledby={TITLE_ID}
      className="flex scroll-mt-24 flex-col gap-10 py-10"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id={TITLE_ID} className={sectionTitle()}>
            {HOME_COPY.boxes.title}
          </h2>
          <p className="m-0 mt-2 text-lead text-ink-soft">
            {HOME_COPY.boxes.subtitle}
          </p>
        </div>
        <TextLink to={routes.buildYourBox()} className="text-lead no-underline">
          {HOME_COPY.boxes.all}
        </TextLink>
      </div>
      <PopularBoxesBody state={state} onRetry={onRetry} />
      {children}
    </section>
  );
}

function PopularBoxesBody({ state, onRetry }: Omit<PopularBoxesProps, 'children'>) {
  switch (state.status) {
    case 'loading':
      return <PageState kind="loading" label={HOME_COPY.boxes.loading} />;
    case 'error':
      return <PageState kind="error" onRetry={onRetry} />;
    case 'empty':
      return (
        <PageState
          kind="empty"
          title={HOME_COPY.boxes.emptyTitle}
          text={HOME_COPY.boxes.emptyText}
        />
      );
    case 'ready':
      return (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-6">
          {state.boxes.map((box, index) => (
            <BoxCard key={box.id} box={box} tile={boxTile(index)} />
          ))}
        </div>
      );
  }
}
