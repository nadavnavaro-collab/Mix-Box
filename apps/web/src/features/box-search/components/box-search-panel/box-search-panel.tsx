import { type BoxSearchPick, MAX_SEARCH_TEXT } from '@mixbox/contracts';
import { useId, useRef } from 'react';
import { ParticipantsStepper } from '../../../../components/participants-stepper';
import { Alert } from '../../../../ui/alert';
import { Button } from '../../../../ui/button';
import { BOX_SEARCH_COPY } from '../../copy';
import type { SearchState } from '../../search-state';
import { SearchPicks } from '../search-picks';
import { SearchSteps } from '../search-steps';

export type BoxSearchPanelProps = {
  text: string;
  onText: (text: string) => void;
  /** Search for `text`, when the shopper presses the button. */
  onSearch: (text: string) => void;
  state: SearchState;
  /** The pick on screen below, if any. */
  shown?: string;
  onPick: (pick: BoxSearchPick) => void;
  onQuickPick: () => void;
  /** The shopper's count: the picks and the shown box follow it. */
  participants: number;
  onParticipants: (count: number) => void;
  /** A box's set count (Date Night), or null when it follows the shopper's. */
  fixedCount: (urlName: string) => number | null;
};

/** "ספרו לנו במילים": the text, the examples, then the answer. */
export function BoxSearchPanel({
  text,
  onText,
  onSearch,
  state,
  shown,
  onPick,
  onQuickPick,
  participants,
  onParticipants,
  fixedCount,
}: BoxSearchPanelProps) {
  const copy = BOX_SEARCH_COPY;
  const titleId = useId();
  const textId = useId();
  const textBox = useRef<HTMLTextAreaElement>(null);
  const loading = state.kind === 'loading';
  const canSearch = text.trim().length > 0 && !loading;

  return (
    <section
      aria-labelledby={titleId}
      className="flex flex-col gap-3 rounded-hero border border-line bg-surface p-6"
    >
      <div className="flex flex-col gap-1">
        <h2 id={titleId} className="m-0 text-heading font-extrabold">
          {copy.title}
        </h2>
        <p className="m-0 text-body text-ink-body">{copy.intro}</p>
      </div>
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (canSearch) onSearch(text);
        }}
      >
        <label htmlFor={textId} className="text-body font-bold">
          {copy.label}
        </label>
        <textarea
          id={textId}
          ref={textBox}
          value={text}
          onChange={(event) => onText(event.target.value)}
          maxLength={MAX_SEARCH_TEXT}
          rows={3}
          placeholder={copy.placeholder}
          className="w-full resize-y rounded-card border-2 border-line-strong bg-white p-3 text-body text-ink focus:border-brand focus:outline-none"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-caption text-ink-body">
            {copy.counter(text.length)}
          </span>
          <Button type="submit" disabled={!canSearch}>
            {copy.submit}
          </Button>
        </div>
      </form>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-caption font-semibold text-ink-body">
          {copy.examplesLabel}
        </span>
        {copy.examples.map((example) => (
          <button
            key={example}
            type="button"
            disabled={loading}
            // An example only fills the text box: the shopper can edit it,
            // and nothing is sent until they press the button
            onClick={() => {
              onText(example);
              textBox.current?.focus();
            }}
            className="min-h-11 cursor-pointer rounded-full border border-line-strong bg-white px-3 text-caption text-ink hover:border-brand disabled:cursor-not-allowed disabled:opacity-60"
          >
            {example}
          </button>
        ))}
      </div>
      {/* Only the current step is announced, by this one status; the steps
          list stays out of the answer's live region so a tick isn't read twice */}
      <p role="status" className="sr-only">
        {loading ? copy.steps[state.step] : null}
      </p>
      {loading && <SearchSteps steps={copy.steps} current={state.step} />}
      <div aria-live="polite">
        <Answer
          state={state}
          shown={shown}
          onPick={onPick}
          onQuickPick={onQuickPick}
          participants={participants}
          onParticipants={onParticipants}
          fixedCount={fixedCount}
        />
      </div>
    </section>
  );
}

function Answer({
  state,
  shown,
  onPick,
  onQuickPick,
  participants,
  onParticipants,
  fixedCount,
}: Omit<BoxSearchPanelProps, 'text' | 'onText' | 'onSearch'>) {
  const copy = BOX_SEARCH_COPY;
  switch (state.kind) {
    // While loading, the steps show above, outside this live region
    case 'idle':
    case 'loading':
      return null;
    // Only a failure is red: a busy search waits, a vague text needs words
    case 'unclear':
      return <Alert tone="info" {...copy.unclear} />;
    case 'off-topic':
      return <Alert tone="info" {...copy.offTopic} />;
    case 'busy':
      return (
        <Alert
          tone="warning"
          {...copy.busy}
          action={<QuickPick onQuickPick={onQuickPick} />}
        />
      );
    case 'unavailable':
      return (
        <Alert
          tone="danger"
          {...copy.unavailable}
          action={<QuickPick onQuickPick={onQuickPick} />}
        />
      );
    case 'picks': {
      const shownFixed = shown === undefined ? null : fixedCount(shown);
      return (
        <div className="flex flex-col gap-6">
          <SearchPicks
            picks={state.picks}
            participants={participants}
            // The guess is news only until the shopper sets their own count
            participantsGuessed={
              state.participantsGuessed && participants === state.participants
            }
            countFor={(pick) => fixedCount(pick.urlName) ?? participants}
            shown={shown}
            onPick={onPick}
          />
          <ParticipantsStep
            value={shownFixed ?? participants}
            fixed={shownFixed !== null}
            onChange={onParticipants}
          />
        </div>
      );
    }
  }
}

/** The way out of a search that can't answer: the quick pick. */
function QuickPick({ onQuickPick }: { onQuickPick: () => void }) {
  return (
    <Button variant="secondary" onClick={onQuickPick}>
      {BOX_SEARCH_COPY.toQuickPick}
    </Button>
  );
}

/** "כמה אנשים מגיעים?": the count the shown box is packed for. */
function ParticipantsStep({
  value,
  fixed,
  onChange,
}: {
  value: number;
  fixed: boolean;
  onChange: (count: number) => void;
}) {
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col items-center gap-3"
    >
      <h3 id={headingId} className="m-0 text-lead font-extrabold">
        {BOX_SEARCH_COPY.participantsTitle}
      </h3>
      <ParticipantsStepper value={value} onChange={onChange} fixed={fixed} />
    </section>
  );
}
