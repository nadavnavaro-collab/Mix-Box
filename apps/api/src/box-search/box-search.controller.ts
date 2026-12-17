import type { BoxSearchResult } from '@mixbox/contracts';
import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { DAY, MINUTE } from '../common/throttle';
import { BoxSearchRequestDto } from './box-search.dto';
import { BoxSearchService } from './box-search.service';

/** Per client IP, as the server trusts it (`TRUST_PROXY`). */
export const SEARCHES_PER_MINUTE = 5;

/** Per client IP a day, so one visitor can't use up the day for everyone. */
export const SEARCHES_PER_DAY = 20;

/**
 * Open to every visitor: the model never sees the visitor's age, and the age
 * rule applies when the chosen box is opened through `GET /api/boxes/:urlName`.
 */
@Controller('box-search')
@UseGuards(ThrottlerGuard)
export class BoxSearchController {
  constructor(private readonly searches: BoxSearchService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @Throttle({
    minute: { limit: SEARCHES_PER_MINUTE, ttl: MINUTE },
    day: { limit: SEARCHES_PER_DAY, ttl: DAY },
  })
  search(@Body() { text }: BoxSearchRequestDto): Promise<BoxSearchResult> {
    return this.searches.search(text);
  }
}
