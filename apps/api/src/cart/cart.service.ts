import {
  type AddCartItemRequest,
  type CartBoxRequest,
  type CartView,
  MAX_CART_BOXES,
} from '@mixbox/contracts';
import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectEntityManager } from '@nestjs/typeorm';
import { type EntityManager, In, IsNull } from 'typeorm';
import type { Viewer } from '../age/viewer';
import { quoteVariantsQuery } from '../box-quote/box-quote.queries';
import { boxNotFound, quoteBox } from '../box-quote/box-quote.service';
import { Box } from '../boxes/entities/box.entity';
import { ProductVariant } from '../catalog/entities/product-variant.entity';
import { cartRowNotFound, sizeNotAvailable, tooManyBoxes } from './cart-errors';
import {
  checkStock,
  lockLiveCart,
  openCart,
  quantitiesInCart,
  touchCart,
} from './cart-writes';
import {
  type CartKey,
  guestCartExpired,
  guestCartParameters,
  liveCartQuery,
} from './cart.queries';
import { emptyCartView } from './cart-view';
import { pricedCart } from './priced-cart';
import { CartBox } from './entities/cart-box.entity';
import { CartItem } from './entities/cart-item.entity';
import { Cart } from './entities/cart.entity';

/**
 * Carts of customers and guests. No price is stored: every answer is the
 * cart priced now, with the stock and the viewer's age rule checked.
 */
@Injectable()
export class CartService {
  constructor(@InjectEntityManager() private readonly manager: EntityManager) {}

  /** No key (a guest without a cookie) and no live cart are both an empty cart. */
  async read(key: CartKey | null, viewer: Viewer): Promise<CartView> {
    if (key === null) return emptyCartView();
    const cart = await liveCartQuery(this.manager, key).getOne();
    return cart ? this.view(this.manager, cart.id, viewer) : emptyCartView();
  }

  /** Adds to the cart's loose line of the size, creating the line (and the cart) if needed. */
  addItem(
    key: CartKey,
    viewer: Viewer,
    { variantId, quantity }: AddCartItemRequest,
  ): Promise<CartView> {
    return this.manager.transaction(async (manager) => {
      const cart = await openCart(manager, key);
      const variant = await this.sizeForSale(manager, variantId, viewer);
      const inCart = await quantitiesInCart(manager, cart.id, [variantId]);
      checkStock(variant, inCart.get(variantId) ?? 0, quantity);
      const line = await manager.findOneBy(CartItem, {
        cartId: cart.id,
        variantId,
        cartBoxId: IsNull(),
      });
      if (line) {
        await manager.update(
          CartItem,
          { id: line.id },
          { quantity: line.quantity + quantity },
        );
      } else {
        await manager.insert(CartItem, {
          cartId: cart.id,
          variantId,
          quantity,
        });
      }
      return this.touchedView(manager, cart.id, viewer);
    });
  }

  setItemQuantity(
    key: CartKey,
    viewer: Viewer,
    itemId: number,
    quantity: number,
  ): Promise<CartView> {
    return this.manager.transaction(async (manager) => {
      const { cartId, line } = await this.ownLooseLine(manager, key, itemId);
      const variant = await this.sizeForSale(manager, line.variantId, viewer);
      const inCart = await quantitiesInCart(manager, cartId, [line.variantId]);
      const restOfCart = (inCart.get(line.variantId) ?? 0) - line.quantity;
      checkStock(variant, restOfCart, quantity);
      await manager.update(CartItem, { id: line.id }, { quantity });
      return this.touchedView(manager, cartId, viewer);
    });
  }

  /** Works for any loose line, also one the viewer can't see (needs-age). */
  removeItem(key: CartKey, viewer: Viewer, itemId: number): Promise<CartView> {
    return this.manager.transaction(async (manager) => {
      const { cartId, line } = await this.ownLooseLine(manager, key, itemId);
      await manager.delete(CartItem, { id: line.id });
      return this.touchedView(manager, cartId, viewer);
    });
  }

  /** Adds a box after exactly the editor's check, plus the whole cart's stock. */
  addBox(
    key: CartKey,
    viewer: Viewer,
    request: CartBoxRequest,
  ): Promise<CartView> {
    return this.manager.transaction(async (manager) => {
      const cart = await openCart(manager, key);
      if (
        (await manager.countBy(CartBox, { cartId: cart.id })) >= MAX_CART_BOXES
      ) {
        throw tooManyBoxes();
      }
      const boxId = await this.checkBox(manager, cart.id, viewer, request, []);
      const { id } = await manager.save(
        manager.create(CartBox, {
          cartId: cart.id,
          boxId,
          participants: request.participants,
        }),
      );
      await this.insertBoxItems(manager, cart.id, id, request);
      return this.touchedView(manager, cart.id, viewer);
    });
  }

  /**
   * Replaces a box's participants and all its items in one transaction, after
   * the same check as adding; the box keeps its place in the cart.
   */
  replaceBox(
    key: CartKey,
    viewer: Viewer,
    cartBoxId: number,
    request: CartBoxRequest,
  ): Promise<CartView> {
    return this.manager.transaction(async (manager) => {
      const { cartId, box } = await this.ownBox(manager, key, cartBoxId);
      const current = await manager.findBy(CartItem, { cartBoxId: box.id });
      const boxId = await this.checkBox(
        manager,
        cartId,
        viewer,
        request,
        current,
      );
      await manager.update(
        CartBox,
        { id: box.id },
        { boxId, participants: request.participants },
      );
      await manager.delete(CartItem, { cartBoxId: box.id });
      await this.insertBoxItems(manager, cartId, box.id, request);
      return this.touchedView(manager, cartId, viewer);
    });
  }

  removeBox(
    key: CartKey,
    viewer: Viewer,
    cartBoxId: number,
  ): Promise<CartView> {
    return this.manager.transaction(async (manager) => {
      const { cartId, box } = await this.ownBox(manager, key, cartBoxId);
      await manager.delete(CartBox, { id: box.id });
      return this.touchedView(manager, cartId, viewer);
    });
  }

  /**
   * `POST /box-quote`'s check (its 400s), the participants a ready-made box
   * allows, and the stock over the whole cart less the box's `current` items.
   * Returns the ready-made box's id, null for one built from scratch.
   */
  private async checkBox(
    manager: EntityManager,
    cartId: number,
    viewer: Viewer,
    request: CartBoxRequest,
    current: CartItem[],
  ): Promise<number | null> {
    const quote = await quoteBox(manager, viewer, {
      boxUrlName: request.boxUrlName,
      lines: request.lines,
    });
    const boxId = await this.readyMadeBoxId(manager, request);

    const variantIds = quote.lines.map((line) => line.variant.id);
    const inCart = await quantitiesInCart(manager, cartId, variantIds);
    for (const item of current) {
      inCart.set(
        item.variantId,
        (inCart.get(item.variantId) ?? 0) - item.quantity,
      );
    }
    for (const line of quote.lines) {
      checkStock(line.variant, inCart.get(line.variant.id) ?? 0, line.packages);
    }
    return boxId;
  }

  /**
   * The active ready-made box of `boxUrlName`, with its fixed count. Box-quote
   * has just found it, but it may have been taken off the site since: the
   * same 400 then.
   */
  private async readyMadeBoxId(
    manager: EntityManager,
    { boxUrlName, participants }: CartBoxRequest,
  ): Promise<number | null> {
    if (boxUrlName === undefined) return null;
    const box = await manager.findOne(Box, {
      where: { urlName: boxUrlName, isActive: true },
      select: { id: true, fixedParticipants: true },
    });
    if (!box) throw boxNotFound(boxUrlName);
    if (
      box.fixedParticipants !== null &&
      participants !== box.fixedParticipants
    ) {
      throw new BadRequestException(
        `participants: box "${boxUrlName}" is for exactly ${box.fixedParticipants}`,
      );
    }
    return box.id;
  }

  private async insertBoxItems(
    manager: EntityManager,
    cartId: number,
    cartBoxId: number,
    { lines }: CartBoxRequest,
  ): Promise<void> {
    await manager.insert(
      CartItem,
      lines.map(({ variantId, packages }) => ({
        cartId,
        cartBoxId,
        variantId,
        quantity: packages,
      })),
    );
  }

  /**
   * At login or registration, in one transaction: the guest cart of
   * `guestTokenHash` joins the customer's. Without a customer cart it is
   * simply taken over; otherwise boxes move as they are, oldest first, up to
   * `MAX_CART_BOXES` (the rest go with the guest cart), loose items of a
   * size the customer has are summed and capped at the stock (less the
   * boxes), the rest move, and the guest cart is deleted. Not the viewer's:
   * what the viewer may see is decided on every read.
   */
  mergeGuestCart(userId: string, guestTokenHash: string): Promise<void> {
    return this.manager.transaction(async (manager) => {
      const guest = await lockLiveCart(manager, { guestTokenHash });
      if (!guest) return;
      const mine = await lockLiveCart(manager, { userId });
      if (!mine) {
        await manager.update(
          Cart,
          { id: guest.id },
          { userId, guestTokenHash: null, updatedAt: () => 'now()' },
        );
        return;
      }
      await this.mergeBoxes(manager, guest.id, mine.id);
      await this.mergeLooseItems(manager, guest.id, mine.id);
      await manager.delete(Cart, { id: guest.id });
      await touchCart(manager, mine.id);
    });
  }

  /**
   * The guest's boxes move as they are, oldest first, while the cart has room
   * under `MAX_CART_BOXES`; the rest go with the guest cart.
   */
  private async mergeBoxes(
    manager: EntityManager,
    guestCartId: number,
    cartId: number,
  ): Promise<void> {
    const room = MAX_CART_BOXES - (await manager.countBy(CartBox, { cartId }));
    if (room <= 0) return;
    const moving = await manager.find(CartBox, {
      select: { id: true },
      where: { cartId: guestCartId },
      order: { createdAt: 'ASC', id: 'ASC' },
      take: room,
    });
    if (moving.length === 0) return;
    const ids = moving.map((box) => box.id);
    await manager.update(CartBox, { id: In(ids) }, { cartId });
    await manager.update(CartItem, { cartBoxId: In(ids) }, { cartId });
  }

  private async mergeLooseItems(
    manager: EntityManager,
    guestCartId: number,
    cartId: number,
  ): Promise<void> {
    const theirs = await manager.findBy(CartItem, {
      cartId: guestCartId,
      cartBoxId: IsNull(),
    });
    if (theirs.length === 0) return;
    const variantIds = theirs.map((item) => item.variantId);
    const [mine, variants] = await Promise.all([
      manager.findBy(CartItem, {
        cartId,
        cartBoxId: IsNull(),
        variantId: In(variantIds),
      }),
      manager.findBy(ProductVariant, { id: In(variantIds) }),
    ]);
    const inCart = await quantitiesInCart(manager, cartId, variantIds);
    const stockOf = new Map(variants.map((v) => [v.id, v.inStock]));
    const mineOf = new Map(mine.map((item) => [item.variantId, item]));

    for (const item of theirs) {
      const own = mineOf.get(item.variantId);
      const inBoxes = (inCart.get(item.variantId) ?? 0) - (own?.quantity ?? 0);
      const available = (stockOf.get(item.variantId) ?? 0) - inBoxes;
      // A line can't be 0: one with nothing left stays at 1 and reads as out of stock
      const quantity = Math.max(
        1,
        Math.min((own?.quantity ?? 0) + item.quantity, available),
      );
      if (own) {
        await manager.update(CartItem, { id: own.id }, { quantity });
      } else {
        await manager.update(CartItem, { id: item.id }, { cartId, quantity });
      }
    }
  }

  /** The daily cleanup: every expired guest cart, its boxes and items with it. */
  async deleteExpiredGuestCarts(): Promise<number> {
    const { affected } = await this.manager
      .createQueryBuilder()
      .delete()
      .from(Cart)
      .where(guestCartExpired('cart'), guestCartParameters)
      .execute();
    return affected ?? 0;
  }

  /** A box of the caller's live cart, with the cart locked; 404 otherwise. */
  private async ownBox(
    manager: EntityManager,
    key: CartKey,
    cartBoxId: number,
  ): Promise<{ cartId: number; box: CartBox }> {
    const cart = await lockLiveCart(manager, key);
    const box = cart
      ? await manager.findOneBy(CartBox, { id: cartBoxId, cartId: cart.id })
      : null;
    if (!cart || !box) throw cartRowNotFound('box');
    return { cartId: cart.id, box };
  }

  /** A loose line of the caller's live cart, with the cart locked; 404 otherwise. */
  private async ownLooseLine(
    manager: EntityManager,
    key: CartKey,
    itemId: number,
  ): Promise<{ cartId: number; line: CartItem }> {
    const cart = await lockLiveCart(manager, key);
    const line = cart
      ? await manager.findOneBy(CartItem, {
          id: itemId,
          cartId: cart.id,
          cartBoxId: IsNull(),
        })
      : null;
    if (!cart || !line) throw cartRowNotFound('item');
    return { cartId: cart.id, line };
  }

  /** The size if it is for sale and the viewer may see it; a 400 otherwise. */
  private async sizeForSale(
    manager: EntityManager,
    variantId: number,
    viewer: Viewer,
  ): Promise<ProductVariant> {
    const variant = await quoteVariantsQuery(
      manager,
      [variantId],
      viewer,
    ).getOne();
    if (!variant) throw sizeNotAvailable(variantId);
    return variant;
  }

  private async touchedView(
    manager: EntityManager,
    cartId: number,
    viewer: Viewer,
  ): Promise<CartView> {
    await touchCart(manager, cartId);
    return this.view(manager, cartId, viewer);
  }

  private async view(
    manager: EntityManager,
    cartId: number,
    viewer: Viewer,
  ): Promise<CartView> {
    return (await pricedCart(manager, cartId, viewer)).view;
  }
}
