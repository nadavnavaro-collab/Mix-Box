import type { ReactNode } from 'react';
import { HOME_ANCHORS } from '../../../../lib/routes';
import { sectionTitle } from '../../constants';
import { HOME_COPY } from '../../copy';
import {
  BuildOptionCard,
  type BuildOptionCardProps,
} from '../build-option-card';

export type HowItWorksProps = {
  /** The ways into Build Your Box, offered in step 1. */
  buildOptions: readonly BuildOptionCardProps[];
};

/** Three steps; the first offers both ways to start a box. */
export function HowItWorks({ buildOptions }: HowItWorksProps) {
  const copy = HOME_COPY.how;
  return (
    <section
      aria-labelledby={HOME_ANCHORS.how}
      className="flex flex-col gap-10 rounded-card bg-surface px-4 py-14 sm:px-10"
    >
      <h2
        id={HOME_ANCHORS.how}
        className={sectionTitle({ align: 'center', className: 'scroll-mt-28' })}
      >
        {copy.title}
      </h2>
      <ol className="m-0 grid list-none grid-cols-1 gap-6 p-0 lg:grid-cols-[1.4fr_1fr_1fr]">
        <Step number={1} title={copy.tell.title} text={copy.tell.text}>
          <div className="flex flex-col gap-3 sm:flex-row lg:flex-col xl:flex-row">
            {buildOptions.map((option) => (
              <BuildOptionCard key={option.to} {...option} />
            ))}
          </div>
        </Step>
        <Step number={2} title={copy.get.title} text={copy.get.text} />
        <Step number={3} title={copy.order.title} text={copy.order.text} />
      </ol>
    </section>
  );
}

type StepProps = {
  number: number;
  title: string;
  text: string;
  children?: ReactNode;
};

function Step({ number, title, text, children }: StepProps) {
  return (
    <li className="flex flex-col gap-3.5 rounded-card bg-white p-8 shadow-header">
      <span
        aria-hidden="true"
        className="flex size-12 items-center justify-center rounded-full bg-brand text-heading font-extrabold text-white"
      >
        {number}
      </span>
      <h3 className="m-0 text-heading font-bold">{title}</h3>
      <p className="m-0 text-body leading-relaxed text-ink-soft">{text}</p>
      {children}
    </li>
  );
}
