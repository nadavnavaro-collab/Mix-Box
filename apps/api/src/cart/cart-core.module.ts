import { Module } from '@nestjs/common';
import { CartCleanup } from './cart-cleanup';
import { CartService } from './cart.service';

/**
 * The cart's data and rules, without HTTP. Separate from `CartModule` so
 * the auth module can merge a guest cart at login without a circular import
 * (the cart's controller needs auth's token verifier).
 */
@Module({
  providers: [CartService, CartCleanup],
  exports: [CartService],
})
export class CartCoreModule {}
