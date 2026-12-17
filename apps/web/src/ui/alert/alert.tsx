import {
  type ComponentProps,
  type ReactNode,
  useEffect,
  useId,
  useRef,
} from 'react';
import { cn } from '../../lib/cn';
import {
  ALERT_ICON_PATH,
  ALERT_ROLE,
  type AlertSize,
  type AlertTone,
  alertGlyphVariants,
  alertIconVariants,
  alertTitleVariants,
  alertVariants,
} from './constants';

export type AlertProps = Omit<
  ComponentProps<'div'>,
  'title' | 'role' | 'children'
> & {
  tone: AlertTone;
  size?: AlertSize;
  /** What happened, in a few words; also the alert's accessible name. */
  title: string;
  /** What to do about it. */
  text?: string;
  /** A link or button that does it ("לבחירה המהירה"). */
  action?: ReactNode;
  /** Anything else the message needs, e.g. a list. */
  children?: ReactNode;
  /** Scroll the alert into view and move focus to it when it appears. */
  focusOnShow?: boolean;
  /**
   * The alert shows itself again (nudge, focus, announcement) when its
   * message changes. With a `showKey`, only a new key does that (e.g. the
   * next failed submit), and a new message updates in place.
   */
  showKey?: string | number;
};

/** Every error, warning and notice on the site: one look, three tones. */
export function Alert({ showKey, ...props }: AlertProps) {
  // A new message is a new alert: React mounts it afresh, so it is
  // announced, nudges and takes focus again
  const key = showKey ?? [props.title, props.text ?? ''].join('\n');
  return <AlertBox key={key} {...props} />;
}

function AlertBox({
  tone,
  size,
  title,
  text,
  action,
  children,
  focusOnShow,
  className,
  ...rest
}: Omit<AlertProps, 'showKey'>) {
  const titleId = useId();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (focusOnShow && ref.current) reveal(ref.current);
  }, [focusOnShow]);

  return (
    <div
      ref={ref}
      role={ALERT_ROLE[tone]}
      aria-labelledby={titleId}
      tabIndex={focusOnShow ? -1 : undefined}
      className={cn(alertVariants({ tone, size }), className)}
      {...rest}
    >
      <span aria-hidden="true" className={alertIconVariants({ tone, size })}>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          className={alertGlyphVariants({ size })}
        >
          <path d={ALERT_ICON_PATH[tone]} />
        </svg>
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <strong id={titleId} className={alertTitleVariants({ tone, size })}>
          {title}
        </strong>
        {text && <p className="m-0 text-message text-ink-body">{text}</p>}
        {children}
        {action && <div className="mt-2 flex flex-wrap gap-2.5">{action}</div>}
      </div>
    </div>
  );
}

/** Brings the alert to the eye and to the screen reader; smooth only when motion is welcome. */
function reveal(element: HTMLElement) {
  const reduce = window.matchMedia?.(
    '(prefers-reduced-motion: reduce)',
  ).matches;
  // jsdom and old browsers have no scrollIntoView options; skip, focus still lands
  element.scrollIntoView?.({
    block: 'nearest',
    behavior: reduce ? 'auto' : 'smooth',
  });
  element.focus({ preventScroll: true });
}
