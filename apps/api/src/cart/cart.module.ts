import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { JsonOnlyGuard } from '../auth/json-only.guard';
import { SameOriginGuard } from '../auth/same-origin.guard';
import { CartCoreModule } from './cart-core.module';
import { CartController } from './cart.controller';
import { CartOwnerGuard } from './cart-owner.guard';

/** `/api/cart`, for customers (a bearer token, as `AuthGuard` checks it) and guests (the cart cookie). */
@Module({
  imports: [CartCoreModule, AuthModule],
  controllers: [CartController],
  providers: [CartOwnerGuard, SameOriginGuard, JsonOnlyGuard],
})
export class CartModule {}
