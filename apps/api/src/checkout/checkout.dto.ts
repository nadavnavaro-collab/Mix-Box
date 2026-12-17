import {
  CHECKOUT_LINE_ID_PATTERN,
  type CheckoutLineId,
  type CheckoutValidateRequest,
  MAX_SHOWN_LINES,
  type ShownLine,
} from '@mixbox/contracts';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  Matches,
  Min,
  ValidateNested,
} from 'class-validator';

class ShownLineDto implements ShownLine {
  @Matches(CHECKOUT_LINE_ID_PATTERN, {
    message: 'id must be item:<id> or box:<id>',
  })
  id!: CheckoutLineId;

  @IsInt()
  @Min(0)
  price!: number;
}

export class CheckoutValidateDto implements CheckoutValidateRequest {
  @IsInt()
  @Min(0)
  shownTotal!: number;

  @IsArray()
  @ArrayMaxSize(MAX_SHOWN_LINES)
  @ValidateNested({ each: true })
  @Type(() => ShownLineDto)
  shownLines!: ShownLineDto[];
}
