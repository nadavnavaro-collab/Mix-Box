import { Link } from 'react-router-dom';
import { ICONS, type IconName } from '../icons';

export type BuildOptionCardProps = {
  title: string;
  text: string;
  to: string;
  icon: IconName;
};

/** One way into Build Your Box: the whole card is the link. */
export function BuildOptionCard({ title, text, to, icon }: BuildOptionCardProps) {
  return (
    <Link
      to={to}
      className="flex flex-1 items-start gap-3 rounded-2xl border-2 border-line bg-surface p-4 text-ink no-underline transition-colors hover:border-brand"
    >
      <span className="text-brand">{ICONS[icon]}</span>
      <span className="flex flex-col gap-0.5">
        <span className="text-lead font-bold">{title}</span>
        <span className="text-body text-ink-soft">{text}</span>
      </span>
    </Link>
  );
}
