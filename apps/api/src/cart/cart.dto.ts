import {
  type AddCartItemRequest,
  type CartBoxRequest,
  MAX_BOX_LINES,
  MIN_PARTICIPANTS,
  type SetCartItemQuantityRequest,
  URL_NAME_PATTERN,
} from '@mixbox/contracts';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsOptional,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { BoxQuoteLineDto } from '../box-quote/box-quote.dto';

/** Postgres `int`: a larger id or count would be a 500 from the database instead of a 400. */
const MAX_INT = 2_147_483_647;

export class AddCartItemDto implements AddCartItemRequest {
  @IsInt()
  @Min(1)
  @Max(MAX_INT)
  variantId!: number;

  /** The upper limit is the stock less the rest of the cart, checked by the service. */
  @IsInt()
  @Min(1)
  @Max(MAX_INT)
  quantity!: number;
}

export class SetCartItemQuantityDto implements SetCartItemQuantityRequest {
  @IsInt()
  @Min(1)
  @Max(MAX_INT)
  quantity!: number;
}

/** The lines exactly as `POST /box-quote` takes them, but never empty: an empty box isn't something to buy. */
export class CartBoxDto implements CartBoxRequest {
  @IsOptional()
  @Matches(URL_NAME_PATTERN, {
    message:
      '$property must be a url name (lowercase letters, digits and dashes)',
  })
  boxUrlName?: string;

  @IsInt()
  @Min(MIN_PARTICIPANTS)
  @Max(MAX_INT)
  participants!: number;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_BOX_LINES)
  @ValidateNested({ each: true })
  @Type(() => BoxQuoteLineDto)
  lines!: BoxQuoteLineDto[];
}

/** `:id` of a cart item or a cart box. */
export class CartRowParamsDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_INT)
  id!: number;
}
