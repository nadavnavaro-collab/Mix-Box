import { sectionTitle } from '../../constants';
import { HOME_COPY } from '../../copy';

const TITLE_ID = 'story-title';

/** Why MIXBOX exists, in two lines. */
export function OurStory() {
  return (
    <section
      aria-labelledby={TITLE_ID}
      className="flex flex-col items-center gap-5 rounded-card bg-surface px-6 py-16 text-center"
    >
      <h2 id={TITLE_ID} className={sectionTitle()}>
        {HOME_COPY.story.title}
      </h2>
      <p className="m-0 max-w-2xl text-lead leading-relaxed text-ink-body">
        {HOME_COPY.story.text}
      </p>
      <p className="m-0 mt-2 text-heading font-bold text-brand">
        {HOME_COPY.story.punchline}
      </p>
    </section>
  );
}
