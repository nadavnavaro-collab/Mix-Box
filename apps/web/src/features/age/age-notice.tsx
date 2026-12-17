import { useState } from 'react';
import { AgeBanner } from './components/age-banner';
import { AgeDialog } from './components/age-dialog';
import { AGE_COPY, type AgeNoticeVariant } from './copy';
import { useAgeQuestion, useAgeStatus } from './hooks';

export type AgeNoticeProps = { variant: AgeNoticeVariant };

/**
 * After a "no": why alcohol is hidden, and a way to change the answer. The
 * question opens again, and this time it can be closed without answering.
 */
export function AgeNotice({ variant }: AgeNoticeProps) {
  const ageStatus = useAgeStatus();
  const [asking, setAsking] = useState(false);
  const { question, reset } = useAgeQuestion(() => setAsking(false));

  if (ageStatus.data?.age !== 'minor') return null;
  return (
    <>
      <AgeBanner
        text={AGE_COPY.notice[variant]}
        actionLabel={AGE_COPY.change}
        onAction={() => setAsking(true)}
      />
      <AgeDialog
        open={asking}
        onDismiss={() => {
          reset();
          setAsking(false);
        }}
        {...question}
      />
    </>
  );
}
