import {
  type BoxQuoteLineRequest,
  type BoxQuoteRequest,
  MAX_BOX_LINES,
  URL_NAME_PATTERN,
} from '@mixbox/contracts';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsOptional,
  Matches,
  Min,
  ValidateNested,
} from 'class-validator';

export class BoxQuoteLineDto implements BoxQuoteLineRequest {
  @IsInt()
  @Min(1)
  variantId!: number;

  /** The upper limit is the size's stock, checked by the service. */
  @IsInt()
  @Min(1)
  packages!: number;
}

export class BoxQuoteRequestDto implements BoxQuoteRequest {
  @IsOptional()
  @Matches(URL_NAME_PATTERN, {
    message:
      '$property must be a url name (lowercase letters, digits and dashes)',
  })
  boxUrlName?: string;

  /** An empty box is a valid quote (nothing, no discount). */
  @IsArray()
  @ArrayMaxSize(MAX_BOX_LINES)
  @ValidateNested({ each: true })
  @Type(() => BoxQuoteLineDto)
  lines!: BoxQuoteLineDto[];
}
