import {
  MIN_PARTICIPANTS,
  type RecommendationQuery,
  URL_NAME_PATTERN,
} from '@mixbox/contracts';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Matches, Min } from 'class-validator';

/** Like the box page: no upper limit on participants; a fixed box ignores it. */
export class RecommendationQueryDto implements RecommendationQuery {
  @Matches(URL_NAME_PATTERN, {
    message:
      '$property must be a url name (lowercase letters, digits and dashes)',
  })
  eventType!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(MIN_PARTICIPANTS)
  participants?: number;
}
