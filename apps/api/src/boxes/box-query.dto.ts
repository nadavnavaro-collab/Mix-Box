import {
  type BoxQuery,
  MIN_PARTICIPANTS,
  URL_NAME_PATTERN,
} from '@mixbox/contracts';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Matches, Min } from 'class-validator';

export class BoxParamsDto {
  @Matches(URL_NAME_PATTERN, {
    message:
      '$property must be a url name (lowercase letters, digits and dashes)',
  })
  urlName!: string;
}

/** No upper limit on participants (the mission); stock is the practical one. */
export class BoxQueryDto implements BoxQuery {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(MIN_PARTICIPANTS)
  participants?: number;
}
