import {
  type Category,
  type ProductListQuery,
  SEARCH_MAX_LENGTH,
} from '@mixbox/contracts';
import { Checkbox } from '../../../../ui/checkbox';
import { FieldGroup } from '../../../../ui/field';
import { SelectField } from '../../../../ui/select-field';
import { TextField } from '../../../../ui/text-field';
import { CATALOG_COPY } from '../../copy';
import { type ShopFilterActions, useSearchText } from '../../hooks';
import { CategoryNav } from '../category-nav';
import { SORT_OPTIONS } from './constants';

export type ShopFiltersProps = {
  categories?: Category[];
  /** The list query the shop sends, read from the URL by `useProductListQuery`. */
  query: ProductListQuery;
  actions: ShopFilterActions;
};

/** The Shop sidebar, in the approved order: search, category, in stock, sort. */
export function ShopFilters({ categories, query, actions }: ShopFiltersProps) {
  const [text, setText] = useSearchText(query.search, actions.setSearch);

  return (
    <aside
      aria-label={CATALOG_COPY.shop.filtersRegion}
      className="flex flex-col gap-6 rounded-card bg-surface p-4 md:w-64 md:shrink-0 md:p-6"
    >
      <TextField
        label={CATALOG_COPY.shop.searchLabel}
        type="search"
        value={text}
        maxLength={SEARCH_MAX_LENGTH}
        placeholder={CATALOG_COPY.shop.searchPlaceholder}
        onChange={(event) => setText(event.target.value)}
      />
      <FieldGroup label={CATALOG_COPY.shop.categoryHeading}>
        {(labelId) => (
          <CategoryNav
            categories={categories}
            selected={query.filters?.category}
            onSelect={actions.setCategory}
            labelledBy={labelId}
          />
        )}
      </FieldGroup>
      <Checkbox
        label={CATALOG_COPY.shop.inStockOnly}
        checked={query.filters?.inStock ?? false}
        onChange={actions.setInStock}
      />
      <SelectField
        label={CATALOG_COPY.shop.sortLabel}
        options={SORT_OPTIONS}
        value={query.sort ?? ''}
        onChange={(value) => actions.setSort(value || undefined)}
      />
    </aside>
  );
}
