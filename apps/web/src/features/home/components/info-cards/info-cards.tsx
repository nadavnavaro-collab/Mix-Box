import type { VariantProps } from 'class-variance-authority';
import { infoCardVariants, infoEyebrowVariants } from '../../constants';
import { HOME_COPY } from '../../copy';

type InfoCardProps = {
  eyebrow: string;
  title: string;
  text: string;
} & Required<VariantProps<typeof infoCardVariants>>;

/** The box discount and the delivery terms, side by side. */
export function InfoCards() {
  return (
    <section className="grid grid-cols-[repeat(auto-fit,minmax(min(320px,100%),1fr))] gap-6 py-10">
      <InfoCard tone="brand" {...HOME_COPY.info.discount} />
      <InfoCard tone="pink" {...HOME_COPY.info.delivery} />
    </section>
  );
}

function InfoCard({ eyebrow, title, text, tone }: InfoCardProps) {
  return (
    <div className={infoCardVariants({ tone })}>
      <span className={infoEyebrowVariants({ tone })}>{eyebrow}</span>
      <h3 className="m-0 text-headline leading-tight font-extrabold">{title}</h3>
      <p className="m-0 text-body leading-relaxed">{text}</p>
    </div>
  );
}
