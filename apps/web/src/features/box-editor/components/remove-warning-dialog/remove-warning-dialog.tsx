import type { BoxGroup } from '@mixbox/contracts';
import { useId } from 'react';
import { Button } from '../../../../ui/button';
import { Dialog } from '../../../../ui/dialog';
import { BOX_EDITOR_COPY } from '../../copy';

export type RemoveWarningDialogProps = {
  open: boolean;
  /** The group the removal would leave empty. */
  group: BoxGroup;
  /** The discount the box has now, which the removal would cancel. */
  percent: number;
  onConfirm: () => void;
  onCancel: () => void;
};

/** "Removing the last game cancels the 12% discount" — remove anyway, or keep it. */
export function RemoveWarningDialog({
  open,
  group,
  percent,
  onConfirm,
  onCancel,
}: RemoveWarningDialogProps) {
  const titleId = useId();
  const copy = BOX_EDITOR_COPY.removeWarning;
  return (
    <Dialog open={open} onDismiss={onCancel} aria-labelledby={titleId}>
      <div className="flex flex-col gap-4 text-center">
        <h2 id={titleId} className="m-0 text-heading font-extrabold">
          {copy.title(group, percent)}
        </h2>
        <p className="m-0 text-body text-ink-soft">{copy.text}</p>
        <div className="flex flex-col gap-2.5">
          <Button onClick={onCancel}>{copy.cancel}</Button>
          <Button variant="secondary" onClick={onConfirm}>
            {copy.confirm}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
