import type { CartView } from '@mixbox/contracts';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { Response } from 'express';
import { CurrentViewer } from '../age/current-viewer.decorator';
import type { Viewer } from '../age/viewer';
import { JsonOnlyGuard } from '../auth/json-only.guard';
import { SameOriginGuard } from '../auth/same-origin.guard';
import { DAY, MINUTE } from '../common/throttle';
import type { Env } from '../config/env.validation';
import {
  CART_COOKIE,
  cartCookieOptions,
  hashCartToken,
  newCartToken,
} from './cart-cookie';
import {
  AddCartItemDto,
  CartBoxDto,
  CartRowParamsDto,
  SetCartItemQuantityDto,
} from './cart.dto';
import {
  type CartOwner,
  CartOwnerGuard,
  CurrentCartOwner,
} from './cart-owner.guard';
import type { CartKey } from './cart.queries';
import { CartService } from './cart.service';
import { OpensGuestCart } from './cart-throttling';

/** Per client IP, as the server trusts it (`TRUST_PROXY`); a quantity stepper writes on every click. */
export const CART_WRITES_PER_MINUTE = 60;
export const CART_WRITES_PER_DAY = 1000;

/** Generous: the header reads the cart on every page; this only stops a flood. */
export const CART_READS_PER_MINUTE = 300;
export const CART_READS_PER_DAY = 20000;

const READ_LIMITS = {
  minute: { limit: CART_READS_PER_MINUTE, ttl: MINUTE },
  day: { limit: CART_READS_PER_DAY, ttl: DAY },
};

const WRITE_LIMITS = {
  minute: { limit: CART_WRITES_PER_MINUTE, ttl: MINUTE },
  day: { limit: CART_WRITES_PER_DAY, ttl: DAY },
};

/**
 * `/api/cart` for customers and guests alike. The guest cookie rides on
 * every request to `/api`, so every write requires our own `Origin`, and a
 * write with a body takes only JSON (a cross-site form can't send it).
 * An add from a guest without a cookie opens a new cart, so those have a
 * tighter per-IP budget of their own (`cart-throttling.ts`).
 * Every answer is the whole cart, priced now.
 */
@Controller('cart')
@UseGuards(ThrottlerGuard)
export class CartController {
  private readonly appOrigin: string;

  constructor(
    private readonly carts: CartService,
    config: ConfigService<Env, true>,
  ) {
    this.appOrigin = config.get('APP_ORIGIN', { infer: true });
  }

  /** A read never creates a cart or a cookie. */
  @Get()
  @UseGuards(CartOwnerGuard)
  @Throttle(READ_LIMITS)
  read(
    @CurrentCartOwner() owner: CartOwner,
    @CurrentViewer() viewer: Viewer,
    @Res({ passthrough: true }) response: Response,
  ): Promise<CartView> {
    noStore(response);
    if (owner.kind === 'user') {
      return this.carts.read({ userId: owner.userId }, viewer);
    }
    return this.carts.read(
      owner.token === null
        ? null
        : { guestTokenHash: hashCartToken(owner.token) },
      viewer,
    );
  }

  @Post('items')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JsonOnlyGuard, SameOriginGuard, CartOwnerGuard)
  @Throttle(WRITE_LIMITS)
  @OpensGuestCart()
  addItem(
    @CurrentCartOwner() owner: CartOwner,
    @CurrentViewer() viewer: Viewer,
    @Body() dto: AddCartItemDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<CartView> {
    return this.write(owner, response, (key) =>
      this.carts.addItem(key, viewer, dto),
    );
  }

  @Patch('items/:id')
  @UseGuards(JsonOnlyGuard, SameOriginGuard, CartOwnerGuard)
  @Throttle(WRITE_LIMITS)
  setItemQuantity(
    @CurrentCartOwner() owner: CartOwner,
    @CurrentViewer() viewer: Viewer,
    @Param() { id }: CartRowParamsDto,
    @Body() { quantity }: SetCartItemQuantityDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<CartView> {
    return this.write(owner, response, (key) =>
      this.carts.setItemQuantity(key, viewer, id, quantity),
    );
  }

  /** No body, so no JSON check: a cross-site form can't send DELETE, and `Origin` is still required. */
  @Delete('items/:id')
  @UseGuards(SameOriginGuard, CartOwnerGuard)
  @Throttle(WRITE_LIMITS)
  removeItem(
    @CurrentCartOwner() owner: CartOwner,
    @CurrentViewer() viewer: Viewer,
    @Param() { id }: CartRowParamsDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<CartView> {
    return this.write(owner, response, (key) =>
      this.carts.removeItem(key, viewer, id),
    );
  }

  @Post('boxes')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JsonOnlyGuard, SameOriginGuard, CartOwnerGuard)
  @Throttle(WRITE_LIMITS)
  @OpensGuestCart()
  addBox(
    @CurrentCartOwner() owner: CartOwner,
    @CurrentViewer() viewer: Viewer,
    @Body() dto: CartBoxDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<CartView> {
    return this.write(owner, response, (key) =>
      this.carts.addBox(key, viewer, dto),
    );
  }

  @Put('boxes/:id')
  @UseGuards(JsonOnlyGuard, SameOriginGuard, CartOwnerGuard)
  @Throttle(WRITE_LIMITS)
  replaceBox(
    @CurrentCartOwner() owner: CartOwner,
    @CurrentViewer() viewer: Viewer,
    @Param() { id }: CartRowParamsDto,
    @Body() dto: CartBoxDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<CartView> {
    return this.write(owner, response, (key) =>
      this.carts.replaceBox(key, viewer, id, dto),
    );
  }

  @Delete('boxes/:id')
  @UseGuards(SameOriginGuard, CartOwnerGuard)
  @Throttle(WRITE_LIMITS)
  removeBox(
    @CurrentCartOwner() owner: CartOwner,
    @CurrentViewer() viewer: Viewer,
    @Param() { id }: CartRowParamsDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<CartView> {
    return this.write(owner, response, (key) =>
      this.carts.removeBox(key, viewer, id),
    );
  }

  /**
   * A guest without a cookie gets a new token; the cookie is set (or its 30
   * days renewed) only after the write succeeds, so a refused first write
   * leaves the browser as it was.
   */
  private async write(
    owner: CartOwner,
    response: Response,
    run: (key: CartKey) => Promise<CartView>,
  ): Promise<CartView> {
    noStore(response);
    if (owner.kind === 'user') return run({ userId: owner.userId });
    const token = owner.token ?? newCartToken();
    const view = await run({ guestTokenHash: hashCartToken(token) });
    response.cookie(CART_COOKIE, token, cartCookieOptions(this.appOrigin));
    return view;
  }
}

/**
 * Set in the handler: `@CurrentViewer()` marks the answer `private` while the
 * arguments are resolved, after any `@Header()`. A cart is never cached.
 */
function noStore(response: Response): void {
  response.setHeader('Cache-Control', 'no-store');
}
