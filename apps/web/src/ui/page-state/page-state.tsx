import type { ReactNode } from 'react';
import { TextLink } from '../text-link';
import { routes } from '../../lib/routes';
import { Alert } from '../alert';
import { Button } from '../button';
import { UI_COPY } from '../copy';
import { pageStateBox } from './constants';

export type PageStateProps =
  | { kind: 'loading'; label?: string }
  | { kind: 'error'; onRetry?: () => void }
  | { kind: 'empty'; title: string; text?: string; children?: ReactNode }
  | { kind: 'not-found'; children?: ReactNode };

/** Loading, error, empty and not-found: the same look on every page. */
export function PageState(props: PageStateProps) {
  switch (props.kind) {
    case 'loading':
      return (
        <div role="status" className={pageStateBox}>
          <span
            aria-hidden="true"
            className="size-10 animate-spin rounded-full border-4 border-line border-t-brand"
          />
          <span className="text-ink-soft">
            {props.label ?? UI_COPY.loading}
          </span>
        </div>
      );
    case 'error':
      return (
        <Alert
          tone="danger"
          title={UI_COPY.error.title}
          text={UI_COPY.error.text}
          action={
            props.onRetry && (
              <Button onClick={props.onRetry}>{UI_COPY.error.retry}</Button>
            )
          }
        />
      );
    case 'empty':
      return (
        <div className={pageStateBox}>
          <h2 className="text-heading font-extrabold">{props.title}</h2>
          {props.text && <p className="text-ink-soft">{props.text}</p>}
          {props.children}
        </div>
      );
    case 'not-found':
      return (
        <div className={pageStateBox}>
          <h2 className="text-heading font-extrabold">
            {UI_COPY.notFound.title}
          </h2>
          <p className="text-ink-soft">{UI_COPY.notFound.text}</p>
          <TextLink to={routes.shop()}>{UI_COPY.notFound.back}</TextLink>
          {props.children}
        </div>
      );
  }
}
