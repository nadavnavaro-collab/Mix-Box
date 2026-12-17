import type { BoxDetail, EventType, Recommendation } from '@mixbox/contracts';
import type { ReactNode } from 'react';
import { BoxContents } from '../../components/box-contents';
import { ParticipantsStepper } from '../../components/participants-stepper';
import { isNotFound } from '../../lib/api-client';
import type { BuildTab } from '../../lib/routes';
import { Button } from '../../ui/button';
import { PageState } from '../../ui/page-state';
import { PageTitle } from '../../ui/page-title';
import { type BoxResultState, boxResultState } from './box-result-state';
import { BuildTabs } from './components/build-tabs';
import { EventCarousel, type SlidePreview } from './components/event-carousel';
import { RecommendationCard } from './components/recommendation-card';
import { QUESTIONNAIRE_COPY } from './copy';
import {
  useBox,
  useBuildState,
  useEventTypes,
  useRecommendation,
} from './hooks';
import {
  type RecommendationState,
  recommendationState,
} from './recommendation-state';

export type BuildYourBoxRouteProps = {
  /** Shown above the tabs; the app passes the 18+ banner. */
  banner?: ReactNode;
  /** Shown under "not found"; the app passes the 18+ hint. */
  notFoundHint?: ReactNode;
  /**
   * The "ספרו לנו במילים" panel, which the app passes in, with what it may do
   * on this screen. Without it the screen is the quick pick alone.
   */
  ai?: (actions: AiPanelActions) => ReactNode;
  /**
   * How the detailed box is shown; the app passes the editor. Without it the
   * packed box is shown as it is.
   */
  boxView?: BoxView;
};

/**
 * Shows a packed box; `busy` while a newer one loads. `tab` is the tab the
 * box belongs to, so each tab keeps its own edit of it.
 */
export type BoxView = (
  box: BoxDetail,
  busy: boolean,
  tab: BuildTab,
) => ReactNode;

/** A box view with its tab already chosen. */
type TabBoxView = (box: BoxDetail, busy: boolean) => ReactNode;

const packedBox: BoxView = (box, busy) => <BoxContents box={box} busy={busy} />;

/** What the screen lets the AI panel do. */
export type AiPanelActions = {
  /** Show a box it picked, packed for `participants`, as the detailed box. */
  showBox: (urlName: string, participants: number) => void;
  /** Switch to the quick pick tab. */
  toQuickPick: () => void;
  /** The AI tab's opened pick, if any. */
  shownBox?: string;
  /** The count that box is packed for. */
  participants: number;
  /** Repack that box for a new count. */
  setParticipants: (count: number) => void;
  /** A box's set count (Date Night), or null when it follows the shopper's. */
  fixedCount: (urlName: string) => number | null;
};

/** /build-your-box: the demo's one screen. Everything it remembers is in the URL. */
export function BuildYourBoxRoute({
  banner,
  notFoundHint,
  ai,
  boxView = packedBox,
}: BuildYourBoxRouteProps) {
  const eventTypes = useEventTypes();
  const state = useBuildState();
  const list = eventTypes.data ?? [];
  const chosen = list.find((e) => e.urlName === state.event);
  // The carousel opens on the first event until one is chosen
  const shown = chosen ?? list[0];
  const count = (eventType?: EventType) =>
    eventType?.fixedParticipants ?? state.participants;

  // Each tab shows only its own box. Without the AI panel there is only the
  // quick pick
  const tab: BuildTab = ai === undefined ? 'pick' : state.tab;
  // "בנו לי בוקס" stores the fact (`built`), and the event decides the box:
  // it shows with the event's reason. A box chosen directly (the Date Night
  // switch, a link from Home) and the AI tab's pick show on their own
  const fromPick = tab === 'pick' && state.built && state.event !== undefined;
  const slide = useRecommendation(shown?.urlName, count(shown));
  const direct = useBox(
    tab === 'ai' ? state.aiBox : fromPick ? undefined : state.box,
    tab === 'ai' ? state.aiParticipants : state.participants,
  );

  if (eventTypes.isPending) {
    return (
      <PageState kind="loading" label={QUESTIONNAIRE_COPY.event.loading} />
    );
  }
  if (eventTypes.isError) {
    return <PageState kind="error" onRetry={() => void eventTypes.refetch()} />;
  }

  const result: Result = !fromPick
    ? boxResultState({
        picked: (tab === 'ai' ? state.aiBox : state.box) !== undefined,
        isPending: direct.isPending,
        isNotFound: isNotFound(direct.error),
        isError: direct.isError,
        data: direct.data,
        isPlaceholderData: direct.isPlaceholderData,
      })
    : recommendationState({
        eventType: chosen,
        asked: true,
        isPending: slide.isPending,
        isNotFound: isNotFound(slide.error),
        isError: slide.isError,
        data: slide.data,
        isPlaceholderData: slide.isPlaceholderData,
      });

  return (
    <BuildYourBoxPage
      banner={banner}
      notFoundHint={notFoundHint}
      tab={state.tab}
      onTab={state.setTab}
      ai={ai?.({
        showBox: state.showBox,
        toQuickPick: () => state.setTab('pick'),
        shownBox: state.aiBox,
        participants: state.aiParticipants,
        setParticipants: state.setAiParticipants,
        fixedCount: (urlName) =>
          list.find((e) => e.box.urlName === urlName)?.fixedParticipants ??
          null,
      })}
      eventTypes={list}
      selected={shown?.urlName}
      onEvent={state.chooseEvent}
      preview={slidePreview(slide)}
      participants={count(shown)}
      fixed={shown?.fixedParticipants != null}
      onParticipants={state.setParticipants}
      onBuild={() => shown && state.build(shown.urlName)}
      result={result}
      boxView={(box, busy) => boxView(box, busy, tab)}
      onRetry={() => void (fromPick ? slide : direct).refetch()}
    />
  );
}

/** The detailed box: the quick pick's recommendation, or a box chosen directly. */
type Result = RecommendationState | BoxResultState;

/** The shown slide's "מה בבוקס": the same query that, once built, is the detailed box. */
function slidePreview(query: {
  data?: Recommendation;
  isError: boolean;
}): SlidePreview {
  if (query.data) return { kind: 'ready', box: query.data.box };
  return query.isError ? { kind: 'error' } : { kind: 'loading' };
}

export type BuildYourBoxPageProps = {
  banner?: ReactNode;
  notFoundHint?: ReactNode;
  tab: BuildTab;
  onTab: (tab: BuildTab) => void;
  ai?: ReactNode;
  eventTypes: EventType[];
  selected?: string;
  onEvent: (urlName: string) => void;
  preview: SlidePreview;
  participants: number;
  fixed: boolean;
  onParticipants: (count: number) => void;
  onBuild: () => void;
  result: Result;
  boxView: TabBoxView;
  onRetry: () => void;
};

export function BuildYourBoxPage({
  banner,
  notFoundHint,
  tab,
  onTab,
  ai,
  result,
  boxView,
  onRetry,
  ...pick
}: BuildYourBoxPageProps) {
  const copy = QUESTIONNAIRE_COPY;
  const quickPick = <QuickPick {...pick} />;
  return (
    <>
      <PageTitle title={copy.page.title} subtitle={copy.page.subtitle} />
      {banner}
      {ai === undefined ? (
        quickPick
      ) : (
        <BuildTabs tab={tab} onTab={onTab} pick={quickPick} ai={ai} />
      )}
      <Answer
        result={result}
        boxView={boxView}
        notFoundHint={notFoundHint}
        onRetry={onRetry}
      />
    </>
  );
}

type QuickPickProps = Pick<
  BuildYourBoxPageProps,
  | 'eventTypes'
  | 'selected'
  | 'onEvent'
  | 'preview'
  | 'participants'
  | 'fixed'
  | 'onParticipants'
  | 'onBuild'
>;

function QuickPick({
  eventTypes,
  selected,
  onEvent,
  preview,
  participants,
  fixed,
  onParticipants,
  onBuild,
}: QuickPickProps) {
  const copy = QUESTIONNAIRE_COPY;
  return (
    <div className="flex flex-col gap-8">
      <Step
        id="question-event"
        step={copy.event.step}
        title={copy.event.title}
        text={copy.event.text}
      >
        <EventCarousel
          eventTypes={eventTypes}
          selected={selected}
          onSelect={onEvent}
          preview={preview}
        />
      </Step>
      <Step
        id="question-participants"
        step={copy.participants.step}
        title={copy.participants.title}
      >
        <div className="flex flex-col items-center gap-4">
          <ParticipantsStepper
            value={participants}
            onChange={onParticipants}
            fixed={fixed}
          />
          <Button size="lg" onClick={onBuild}>
            {copy.build.button}
          </Button>
        </div>
      </Step>
    </div>
  );
}

type StepProps = {
  id: string;
  step: string;
  title: string;
  text?: string;
  children: ReactNode;
};

function Step({ id, step, title, text, children }: StepProps) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <div className="flex flex-col items-center gap-2.5 text-center">
        <span className="rounded-full bg-line px-3.5 py-1.5 text-caption font-bold text-brand">
          {step}
        </span>
        <h2 id={id} className="m-0 text-heading font-extrabold">
          {title}
        </h2>
        {text && <p className="m-0 text-body text-ink-body">{text}</p>}
      </div>
      {children}
    </section>
  );
}

type AnswerProps = {
  result: Result;
  boxView: TabBoxView;
  notFoundHint?: ReactNode;
  onRetry: () => void;
};

function Answer({
  result: state,
  boxView,
  notFoundHint,
  onRetry,
}: AnswerProps) {
  switch (state.kind) {
    case 'none':
      return null;
    case 'loading':
      return (
        <PageState kind="loading" label={QUESTIONNAIRE_COPY.result.loading} />
      );
    case 'not-found':
      return <PageState kind="not-found">{notFoundHint}</PageState>;
    case 'error':
      return <PageState kind="error" onRetry={onRetry} />;
    case 'ready':
      return 'recommendation' in state ? (
        <RecommendationCard
          recommendation={state.recommendation}
          eventType={state.eventType}
          busy={state.busy}
        >
          {boxView(state.recommendation.box, state.busy)}
        </RecommendationCard>
      ) : (
        boxView(state.box, state.busy)
      );
  }
}
