import type { AgeStatusResponse } from '@mixbox/contracts';
import { Body, Controller, Get, HttpCode, Post, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Response } from 'express';
import type { Env } from '../config/env.validation';
import { AGE_COOKIE, AGE_COOKIE_VALUES, ageCookieOptions } from './age-cookie';
import { AgeDeclarationDto } from './age-declaration.dto';
import { CurrentViewer } from './current-viewer.decorator';
import type { Viewer } from './viewer';

/** The 18+ self-declaration, no login needed. The cookie is httpOnly, so the web app asks here. */
@Controller('age-declaration')
export class AgeController {
  constructor(private readonly config: ConfigService<Env, true>) {}

  @Get()
  status(@CurrentViewer() viewer: Viewer): AgeStatusResponse {
    return { age: viewer.age };
  }

  /** Saves the answer, yes or no; answering again replaces it. */
  @Post()
  @HttpCode(200)
  declare(
    @Body() { adult }: AgeDeclarationDto,
    @Res({ passthrough: true }) response: Response,
  ): AgeStatusResponse {
    const age = adult ? 'adult' : 'minor';
    response.cookie(
      AGE_COOKIE,
      AGE_COOKIE_VALUES[age],
      ageCookieOptions(this.config.get('NODE_ENV', { infer: true }), adult),
    );
    return { age };
  }
}
