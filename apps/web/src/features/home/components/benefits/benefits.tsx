import { HOME_COPY } from '../../copy';
import { ICONS, type IconName } from '../icons';

export type Benefit = { icon: IconName; title: string; text: string };

const BENEFITS: Benefit[] = [
  { icon: 'star', ...HOME_COPY.benefits.vibe },
  { icon: 'box', ...HOME_COPY.benefits.fullBox },
  { icon: 'sliders', ...HOME_COPY.benefits.personal },
  { icon: 'truck', ...HOME_COPY.benefits.delivery },
];

/** Four short promises under the hero. */
export function Benefits() {
  return (
    <section aria-label={HOME_COPY.benefits.label} className="border-b border-line">
      <ul className="m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-8 p-0 py-6">
        {BENEFITS.map((benefit) => (
          <li key={benefit.icon} className="flex items-start gap-3.5">
            <span className="text-brand">{ICONS[benefit.icon]}</span>
            <div>
              <p className="m-0 text-lead font-bold">{benefit.title}</p>
              <p className="m-0 mt-1 text-body text-ink-soft">{benefit.text}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
