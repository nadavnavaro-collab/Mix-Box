import { AgeTag } from '../../../../components/age-tag';
import { Button } from '../../../../ui/button';

export type AgeBannerProps = {
  text: string;
  actionLabel: string;
  onAction: () => void;
};

/** The approved 18+ banner: why alcohol is hidden, and one button. */
export function AgeBanner({ text, actionLabel, onAction }: AgeBannerProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line-strong bg-surface px-5 py-4 text-start">
      <div className="flex items-center gap-3">
        <AgeTag size="lg" />
        <span className="text-body leading-normal">{text}</span>
      </div>
      <Button variant="secondary" onClick={onAction}>
        {actionLabel}
      </Button>
    </div>
  );
}
