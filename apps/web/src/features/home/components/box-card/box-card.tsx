import type { BoxSummary } from '@mixbox/contracts';
import { PriceTag } from '../../../../components/price-tag';
import { routes } from '../../../../lib/routes';
import { ButtonLink } from '../../../../ui/button-link';
import { boxCardVariants, type BoxTile } from '../../constants';
import { HOME_COPY } from '../../copy';

export type BoxCardProps = { box: BoxSummary; tile: BoxTile };

/** A ready-made box: what it is, for how many, from what price, and the way in. */
export function BoxCard({ box, tile }: BoxCardProps) {
  return (
    <article className={boxCardVariants({ tile })}>
      <img
        src={box.imagePath}
        alt=""
        loading="lazy"
        className="block h-44 w-full rounded-2xl bg-white/55 object-contain"
      />
      <div className="flex flex-col gap-1">
        <span className="text-caption font-semibold text-brand">{box.title}</span>
        <h3 className="m-0 text-heading font-bold">{box.name}</h3>
      </div>
      <p className="m-0 text-body leading-normal text-ink-body">{box.description}</p>
      <p className="m-0 text-caption text-ink-body">
        {HOME_COPY.boxes.people(box.fixedParticipants)}
      </p>
      <BoxCardPrice fromPrice={box.fromPrice} />
      <ButtonLink
        to={routes.buildYourBox({ box: box.urlName })}
        variant="secondary"
        aria-label={HOME_COPY.boxes.viewBox(box.name)}
        className="mt-auto"
      >
        {HOME_COPY.boxes.view}
      </ButtonLink>
    </article>
  );
}

/** The from-price; none until the API has computed one. */
function BoxCardPrice({ fromPrice }: Pick<BoxSummary, 'fromPrice'>) {
  if (fromPrice === null) return null;
  return (
    <p className="m-0">
      <PriceTag amount={fromPrice} from />
    </p>
  );
}
