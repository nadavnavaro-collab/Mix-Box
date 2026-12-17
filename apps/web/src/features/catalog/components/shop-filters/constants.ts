import { PRODUCT_SORTS, type ProductSort } from '@mixbox/contracts';
import type { SelectOption } from '../../../../ui/select-field';
import { CATALOG_COPY } from '../../copy';

/** '' stands for the catalog's own order, which has no `sort` value. */
export type SortChoice = ProductSort | '';

export const SORT_OPTIONS: SelectOption<SortChoice>[] = [
  { value: '', label: CATALOG_COPY.shop.defaultSort },
  ...Object.values(PRODUCT_SORTS).map((sort) => ({
    value: sort,
    label: CATALOG_COPY.shop.sorts[sort],
  })),
];
