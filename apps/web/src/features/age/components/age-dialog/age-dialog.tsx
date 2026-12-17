import { useId } from 'react';
import { AgeTag } from '../../../../components/age-tag';
import { Button } from '../../../../ui/button';
import { Dialog } from '../../../../ui/dialog';
import { AGE_COPY } from '../../copy';

export type AgeDialogProps = {
  open: boolean;
  onAnswer: (adult: boolean) => void;
  /** Leave out to make the question blocking (the first visit). */
  onDismiss?: () => void;
  /** The answer being saved (none while idle): its button says so, and both wait. */
  pendingAnswer?: boolean;
  isError?: boolean;
};

/** "Are you 18 or older?" with a yes and a no. */
export function AgeDialog({
  open,
  onAnswer,
  onDismiss,
  pendingAnswer,
  isError = false,
}: AgeDialogProps) {
  const titleId = useId();
  const isSaving = pendingAnswer !== undefined;
  const label = (adult: boolean, text: string) =>
    pendingAnswer === adult ? AGE_COPY.saving : text;
  return (
    <Dialog open={open} onDismiss={onDismiss} aria-labelledby={titleId}>
      <div className="flex flex-col items-center gap-4 text-center">
        <AgeTag size="lg" />
        <h2 id={titleId} className="m-0 text-section font-extrabold">
          {AGE_COPY.question.title}
        </h2>
        <p className="m-0 text-body text-ink-soft">{AGE_COPY.question.text}</p>
        <div className="flex w-full flex-col gap-2.5">
          <Button onClick={() => onAnswer(true)} disabled={isSaving}>
            {label(true, AGE_COPY.question.adult)}
          </Button>
          <Button
            variant="secondary"
            onClick={() => onAnswer(false)}
            disabled={isSaving}
          >
            {label(false, AGE_COPY.question.minor)}
          </Button>
        </div>
        {isError && (
          <span role="alert" className="text-caption text-danger">
            {AGE_COPY.saveFailed}
          </span>
        )}
      </div>
    </Dialog>
  );
}
