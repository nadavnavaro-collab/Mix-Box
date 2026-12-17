import type { Category } from '@mixbox/contracts';
import { CATALOG_COPY } from '../../copy';
import { categoryItems } from './category-items';
import { categoryCountVariants, categoryItemVariants } from './constants';

export type CategoryNavProps = {
  /** undefined while loading: only "הכול", without a count. */
  categories?: Category[];
  /** urlName of the selected category; undefined = all. */
  selected?: string;
  onSelect: (urlName?: string) => void;
  /** id of the visible label that names the list. */
  labelledBy: string;
};

/** A column beside the grid on desktop, a scrolling row on mobile; each category with its product count. */
export function CategoryNav({
  categories,
  selected,
  onSelect,
  labelledBy,
}: CategoryNavProps) {
  return (
    <nav
      aria-labelledby={labelledBy}
      className="flex gap-2 overflow-x-auto pb-1 md:flex-col md:overflow-visible"
    >
      {categoryItems(categories).map((item) => {
        const isSelected = item.urlName === selected;
        return (
          <button
            key={item.urlName ?? 'all'}
            type="button"
            aria-pressed={isSelected}
            aria-label={CATALOG_COPY.shop.categoryLabel(
              item.name,
              item.productCount,
            )}
            onClick={() => onSelect(item.urlName)}
            className={categoryItemVariants({ selected: isSelected })}
          >
            <span>{item.name}</span>
            {item.productCount !== undefined && (
              <span className={categoryCountVariants({ selected: isSelected })}>
                {item.productCount}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}
