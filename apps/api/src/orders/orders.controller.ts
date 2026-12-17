import type { OrderSummary, OrderView, Paginated } from '@mixbox/contracts';
import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { Response } from 'express';
import { CurrentViewer } from '../age/current-viewer.decorator';
import type { Viewer } from '../age/viewer';
import { AuthGuard, type RequestUser } from '../auth/auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { JsonOnlyGuard } from '../auth/json-only.guard';
import { SameOriginGuard } from '../auth/same-origin.guard';
import { DAY, MINUTE } from '../common/throttle';
import { IdempotencyKey } from './idempotency-key.decorator';
import { CustomerThrottlerGuard } from './orders-throttling';
import {
  CreateOrderDto,
  OrderHistoryQueryDto,
  OrderParamsDto,
} from './orders.dto';
import { OrdersService } from './orders.service';

/** Per customer (`CustomerThrottlerGuard`): an order now and then; a retry reuses its key. */
export const ORDERS_PLACED_PER_MINUTE = 10;
export const ORDERS_PLACED_PER_DAY = 100;

/** Per client IP: the history pages are read now and then. */
export const ORDER_READS_PER_MINUTE = 120;
export const ORDER_READS_PER_DAY = 5000;

const READ_LIMITS = {
  minute: { limit: ORDER_READS_PER_MINUTE, ttl: MINUTE },
  day: { limit: ORDER_READS_PER_DAY, ttl: DAY },
};

/**
 * `/api/orders`, for logged-in customers; each one reaches only their own
 * orders. Reads are throttled per IP before the login check; placing an
 * order per customer, after it.
 */
@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  /**
   * Places the order from the customer's cart: 201 with the order, or 200
   * with the order an earlier submit of the same key placed.
   */
  @Post()
  @UseGuards(JsonOnlyGuard, SameOriginGuard, AuthGuard, CustomerThrottlerGuard)
  @Throttle({
    minute: { limit: ORDERS_PLACED_PER_MINUTE, ttl: MINUTE },
    day: { limit: ORDERS_PLACED_PER_DAY, ttl: DAY },
  })
  async place(
    @CurrentUser() user: RequestUser,
    @CurrentViewer() viewer: Viewer,
    @IdempotencyKey() key: string,
    @Body() dto: CreateOrderDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<OrderView> {
    response.setHeader('Cache-Control', 'no-store');
    const { order, created } = await this.orders.place(
      user.id,
      viewer,
      key,
      dto,
    );
    response.status(created ? HttpStatus.CREATED : HttpStatus.OK);
    return order;
  }

  @Get()
  @UseGuards(ThrottlerGuard, AuthGuard)
  @Throttle(READ_LIMITS)
  list(
    @CurrentUser() user: RequestUser,
    @Query() page: OrderHistoryQueryDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<Paginated<OrderSummary>> {
    response.setHeader('Cache-Control', 'no-store');
    return this.orders.list(user.id, page);
  }

  @Get(':orderNumber')
  @UseGuards(ThrottlerGuard, AuthGuard)
  @Throttle(READ_LIMITS)
  find(
    @CurrentUser() user: RequestUser,
    @Param() { orderNumber }: OrderParamsDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<OrderView> {
    response.setHeader('Cache-Control', 'no-store');
    return this.orders.find(user.id, orderNumber);
  }
}
