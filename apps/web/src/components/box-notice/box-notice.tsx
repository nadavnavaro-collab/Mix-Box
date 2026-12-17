import type { BoxNotice as Notice } from '@mixbox/contracts';
import { Alert } from '../../ui/alert';
import { BOX_COPY } from '../copy';

export type BoxNoticeProps = { notice: Notice };

/** One reason the box differs from its recipe, in the shopper's words: information, not a failure. */
export function BoxNotice({ notice }: BoxNoticeProps) {
  return <Alert tone="info" size="sm" title={BOX_COPY.notice(notice)} />;
}
