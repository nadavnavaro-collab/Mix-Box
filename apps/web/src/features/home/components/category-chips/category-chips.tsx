import { Link } from 'react-router-dom';
import { routes } from '../../../../lib/routes';
import { sectionTitle } from '../../constants';
import { HOME_COPY } from '../../copy';

export type CategoryChip = { urlName: string; label: string };
export type CategoryChipsProps = { categories: readonly CategoryChip[] };

const TITLE_ID = 'categories-title';

/** Shortcuts into the shop, one category each. */
export function CategoryChips({ categories }: CategoryChipsProps) {
  return (
    <div className="flex flex-col gap-4">
      <h2 id={TITLE_ID} className={sectionTitle({ size: 'md' })}>
        {HOME_COPY.categories.title}
      </h2>
      <nav aria-labelledby={TITLE_ID} className="flex flex-wrap gap-3">
        {categories.map((category) => (
          <Link
            key={category.urlName}
            to={routes.shop(category.urlName)}
            className="rounded-full bg-line px-5.5 py-3 text-body font-semibold no-underline transition-colors hover:bg-line-strong hover:text-brand"
          >
            {category.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
