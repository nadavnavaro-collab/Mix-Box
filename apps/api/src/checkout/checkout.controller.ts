import type { CheckoutValidateResponse } from '@mixbox/contracts';
import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { Response } from 'express';
import { CurrentViewer } from '../age/current-viewer.decorator';
import type { Viewer } from '../age/viewer';
import { AuthGuard, type RequestUser } from '../auth/auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { DAY, MINUTE } from '../common/throttle';
import { CheckoutValidateDto } from './checkout.dto';

import { CheckoutService } from './checkout.service';

/** Per client IP: the checkout page reviews on load and after each fix in the cart. */
export const CHECKOUT_REVIEWS_PER_MINUTE = 60;
export const CHECKOUT_REVIEWS_PER_DAY = 2000;

/**
 * `/api/checkout`. A POST that writes nothing: it carries what the page
 * showed. Authenticated by the bearer token only (no cookie decides whose
 * cart it is), so it needs no Origin check.
 */
@Controller('checkout')
@UseGuards(ThrottlerGuard, AuthGuard)
export class CheckoutController {
  constructor(private readonly checkout: CheckoutService) {}

  @Post('validate')
  @HttpCode(HttpStatus.OK)
  @Throttle({
    minute: { limit: CHECKOUT_REVIEWS_PER_MINUTE, ttl: MINUTE },
    day: { limit: CHECKOUT_REVIEWS_PER_DAY, ttl: DAY },
  })
  validate(
    @CurrentUser() user: RequestUser,
    @CurrentViewer() viewer: Viewer,
    @Body() shown: CheckoutValidateDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<CheckoutValidateResponse> {
    // After @CurrentViewer(), which marks the answer private
    response.setHeader('Cache-Control', 'no-store');
    return this.checkout.validate(user.id, viewer, shown);
  }
}
