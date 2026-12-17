import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { JsonOnlyGuard } from '../auth/json-only.guard';
import { SameOriginGuard } from '../auth/same-origin.guard';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';

/** `/api/orders`: placing an order from the cart, and the customer's order history. */
@Module({
  imports: [AuthModule],
  controllers: [OrdersController],
  providers: [OrdersService, JsonOnlyGuard, SameOriginGuard],
})
export class OrdersModule {}
