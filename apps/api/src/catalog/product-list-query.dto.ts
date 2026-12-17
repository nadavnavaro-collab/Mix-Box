import {
  MAX_PAGE_LIMIT,
  normalizeSearch,
  PRODUCT_SORTS,
  type PageQuery,
  type ProductFilters,
  type ProductListQuery,
  type ProductSort,
  SEARCH_MAX_LENGTH,
  URL_NAME_PATTERN,
} from '@mixbox/contracts';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

/** Query strings carry text; these become booleans, anything else fails @IsBoolean. */
const BOOLEAN_TEXT: Record<string, boolean> = {
  true: true,
  '1': true,
  false: false,
  '0': false,
};

const toBoolean = ({ value }: { value: unknown }) =>
  typeof value === 'string' && value in BOOLEAN_TEXT
    ? BOOLEAN_TEXT[value]
    : value;

const URL_NAME_MESSAGE =
  '$property must be a url name (lowercase letters, digits and dashes)';

class ProductFiltersDto implements ProductFilters {
  @IsOptional()
  @Matches(URL_NAME_PATTERN, { message: URL_NAME_MESSAGE })
  category?: string;

  @IsOptional()
  @Matches(URL_NAME_PATTERN, { message: URL_NAME_MESSAGE })
  subcategory?: string;

  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  inStock?: boolean;
}

export class PageQueryDto implements PageQuery {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_PAGE_LIMIT)
  limit?: number;
}

/** Validates `ProductListQuery`; implementing it keeps the two from drifting. */
export class ProductListQueryDto implements ProductListQuery {
  @IsOptional()
  @ValidateNested()
  @Type(() => ProductFiltersDto)
  filters?: ProductFiltersDto;

  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? normalizeSearch(value) : value,
  )
  @IsString()
  @MaxLength(SEARCH_MAX_LENGTH)
  search?: string;

  @IsOptional()
  @IsIn(PRODUCT_SORTS)
  sort?: ProductSort;

  @IsOptional()
  @ValidateNested()
  @Type(() => PageQueryDto)
  pagination?: PageQueryDto;
}

/** `:urlName` in a product path: a malformed one is a 400 before any query runs. */
export class ProductParamsDto {
  @Matches(URL_NAME_PATTERN, { message: URL_NAME_MESSAGE })
  urlName!: string;
}
