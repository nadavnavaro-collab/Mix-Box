import { IDEMPOTENCY_KEY_HEADER } from '@mixbox/contracts';
import {
  BadRequestException,
  createParamDecorator,
  type ExecutionContext,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import type { Request } from 'express';

/**
 * `@IdempotencyKey() key: string`: the header a client generates once per
 * payment attempt: a random (v4) UUID, unique per customer. Required, so no
 * submit can ever create a second order.
 */
export const IdempotencyKey = createParamDecorator(
  (_data: unknown, context: ExecutionContext): string => {
    const key = context
      .switchToHttp()
      .getRequest<Request>()
      .header(IDEMPOTENCY_KEY_HEADER);
    if (key === undefined || !isUUID(key, 4)) {
      throw new BadRequestException(
        `${IDEMPOTENCY_KEY_HEADER} header must be a v4 UUID`,
      );
    }
    return key.toLowerCase();
  },
);
