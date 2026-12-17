import {
  type BoxItem,
  type CartBoxView,
  type CartView,
  CheckoutBlockerCode,
  type CreateOrderRequest,
  FulfillmentMethod,
  isHiddenCartItem,
  DEFAULT_PAGE_LIMIT,
  formatOrderNumber,
  type OrderSummary,
  type OrderView,
  type PageQuery,
  type Paginated,
  parseOrderNumber,
} from '@mixbox/contracts';
import { deliveryFee } from '@mixbox/pricing';
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectEntityManager } from '@nestjs/typeorm';
import { type EntityManager, QueryFailedError } from 'typeorm';
import type { Viewer } from '../age/viewer';
import { lockLiveCart } from '../cart/cart-writes';
import type { CartRows } from '../cart/cart-view';
import { Cart } from '../cart/entities/cart.entity';
import { pricedCart } from '../cart/priced-cart';
import { checkoutBlockers } from '../checkout/checkout-review';
import { UsersService } from '../users/users.service';
import { deductStock } from './deduct-stock';
import { OrderBox } from './entities/order-box.entity';
import { OrderItem } from './entities/order-item.entity';
import { Order } from './entities/order.entity';
import {
  cartChanged,
  cartEmpty,
  idempotencyKeyMismatch,
  totalChanged,
} from './order-errors';
import { readOrderView } from './order-view';
import { orderItemCount } from './orders.queries';
import { requestHash } from './request-hash';

/** One payment attempt: its Idempotency-Key and the hash of what it sent. */
interface Attempt {
  key: string;
  hash: string;
}

export interface PlacedOrder {
  order: OrderView;
  /** False when the Idempotency-Key found an order placed before. */
  created: boolean;
}

/** A box item as an order item: what the customer saw, frozen. */
const boxItemRow = (item: BoxItem) => ({
  variantId: item.variant.id,
  productName: item.productName,
  productUrlName: item.productUrlName,
  sizeLabel: item.variant.label,
  unitPrice: item.variant.price,
  quantity: item.packages,
  lineTotal: item.total,
});

@Injectable()
export class OrdersService {
  constructor(
    @InjectEntityManager() private readonly manager: EntityManager,
    private readonly users: UsersService,
  ) {}

  /**
   * One transaction: the customer's cart locked and priced again through the
   * cart's own code, every refusal before anything is written, then the
   * stock, the order with its snapshots, the profile, and the cart deleted.
   */
  async place(
    userId: string,
    viewer: Viewer,
    idempotencyKey: string,
    request: CreateOrderRequest,
  ): Promise<PlacedOrder> {
    const attempt = { key: idempotencyKey, hash: requestHash(request) };
    try {
      return await this.manager.transaction((manager) =>
        this.placeIn(manager, userId, viewer, attempt, request),
      );
    } catch (error) {
      // One key twice at once that the cart lock didn't serialise (no cart yet to lock)
      if (isUniqueViolation(error, 'UQ_order_user_idempotency_key')) {
        const placed = await this.replay(this.manager, userId, attempt);
        if (placed) return placed;
      }
      throw error;
    }
  }

  private async placeIn(
    manager: EntityManager,
    userId: string,
    viewer: Viewer,
    attempt: Attempt,
    request: CreateOrderRequest,
  ): Promise<PlacedOrder> {
    // The lock first: a second submit waits here, then finds the first's order
    const cart = await lockLiveCart(manager, { userId });
    const placed = await this.replay(manager, userId, attempt);
    if (placed) return placed;
    if (!cart) throw cartEmpty();

    const { rows, view } = await pricedCart(manager, cart.id, viewer);
    const blockers = checkoutBlockers(view);
    if (blockers.some((b) => b.code === CheckoutBlockerCode.EMPTY_CART)) {
      throw cartEmpty();
    }
    if (blockers.length > 0) throw cartChanged(blockers);
    const fee = deliveryFee(request.method, view.totals.finalTotal);
    const total = view.totals.finalTotal + fee;
    if (total !== request.shownTotal) {
      throw totalChanged(request.shownTotal, total);
    }

    await deductStock(manager, rows.items);
    const order = await this.insertOrder(manager, {
      userId,
      idempotencyKey: attempt.key,
      requestHash: attempt.hash,
      request,
      view,
      rows,
      fee,
    });
    // Saving is for a delivery only (AC6); the DTO refuses it with pickup
    const saved =
      request.saveAddress &&
      request.method === FulfillmentMethod.DELIVERY &&
      request.address
        ? { phone: request.phone, address: request.address }
        : {};
    await this.users.saveCheckoutDetails(manager, userId, {
      ...saved,
      ...(request.marketingConsent === true ? { marketingConsent: true } : {}),
    });
    await manager.delete(Cart, { id: cart.id });
    return { order: await readOrderView(manager, order), created: true };
  }

  /**
   * The customer's orders, newest first, one page. The item count is
   * computed in SQL from the order's own rows (`orderItemCount`).
   */
  async list(
    userId: string,
    { page = 1, limit = DEFAULT_PAGE_LIMIT }: PageQuery,
  ): Promise<Paginated<OrderSummary>> {
    const mine = this.manager
      .createQueryBuilder(Order, 'o')
      .where('o.userId = :userId', { userId });
    const [rows, total] = await Promise.all([
      mine
        .clone()
        .select('o.orderNumber', 'orderNumber')
        .addSelect('o.status', 'status')
        .addSelect('o.createdAt', 'createdAt')
        .addSelect('o.method', 'method')
        .addSelect('o.total', 'total')
        .addSelect(orderItemCount(mine, 'o'), 'itemCount')
        .orderBy('o.createdAt', 'DESC')
        .addOrderBy('o.id', 'DESC')
        .offset((page - 1) * limit)
        .limit(limit)
        .getRawMany<{
          orderNumber: number;
          status: OrderSummary['status'];
          createdAt: Date;
          method: OrderSummary['method'];
          total: number;
          itemCount: string;
        }>(),
      mine.getCount(),
    ]);
    return {
      data: rows.map((row) => ({
        orderNumber: formatOrderNumber(row.orderNumber),
        status: row.status,
        createdAt: row.createdAt.toISOString(),
        method: row.method,
        itemCount: Number(row.itemCount),
        total: row.total,
      })),
      meta: { page, limit, total },
    };
  }

  /** One of the customer's orders; anyone else's, or no such number, is the same 404. */
  async find(userId: string, orderNumber: string): Promise<OrderView> {
    const sequence = parseOrderNumber(orderNumber);
    const order =
      sequence === null
        ? null
        : await this.manager.findOneBy(Order, {
            orderNumber: sequence,
            userId,
          });
    if (!order) throw new NotFoundException('Order not found');
    return readOrderView(this.manager, order);
  }

  /**
   * The order this customer placed with the attempt's key (keys are per
   * customer); a 422 when that order was placed with another body.
   */
  private async replay(
    manager: EntityManager,
    userId: string,
    { key, hash }: Attempt,
  ): Promise<PlacedOrder | null> {
    const existing = await manager.findOneBy(Order, {
      userId,
      idempotencyKey: key,
    });
    if (!existing) return null;
    if (existing.requestHash !== hash) throw idempotencyKeyMismatch();
    return { order: await readOrderView(manager, existing), created: false };
  }

  /** Order, boxes and items 1:1 from the cart, as the priced view shows them. */
  private async insertOrder(
    manager: EntityManager,
    {
      userId,
      idempotencyKey,
      requestHash,
      request,
      view,
      rows,
      fee,
    }: {
      userId: string;
      idempotencyKey: string;
      requestHash: string;
      request: CreateOrderRequest;
      view: CartView;
      rows: CartRows;
      fee: number;
    },
  ): Promise<Order> {
    const address =
      request.method === FulfillmentMethod.DELIVERY ? request.address : null;
    const order = await manager.save(
      manager.create(Order, {
        userId,
        idempotencyKey,
        requestHash,
        method: request.method,
        phone: request.phone,
        city: address?.city ?? null,
        street: address?.street ?? null,
        buildingNumber: address?.buildingNumber ?? null,
        apartment: address?.apartment ?? null,
        floor: address?.floor ?? null,
        deliveryNotes: address?.notes ?? null,
        regularTotal: view.totals.regularTotal,
        discount: view.totals.discount,
        deliveryFee: fee,
        total: view.totals.finalTotal + fee,
      }),
    );
    const sourceOf = new Map(rows.boxes.map((box) => [box.id, box.boxId]));
    for (const box of view.boxes) {
      const { id: orderBoxId } = await manager.save(
        manager.create(OrderBox, this.boxRow(order.id, box, sourceOf)),
      );
      await manager.insert(
        OrderItem,
        box.items.map((item) => ({
          orderId: order.id,
          orderBoxId,
          ...boxItemRow(item),
        })),
      );
    }
    const loose = view.items.flatMap((item) =>
      isHiddenCartItem(item)
        ? []
        : [
            {
              orderId: order.id,
              variantId: item.variantId,
              productName: item.productName,
              productUrlName: item.productUrlName,
              sizeLabel: item.variant.label,
              unitPrice: item.unitPrice,
              quantity: item.quantity,
              lineTotal: item.lineTotal,
            },
          ],
    );
    if (loose.length > 0) await manager.insert(OrderItem, loose);
    // Re-read for the identity order number and createdAt
    return manager.findOneByOrFail(Order, { id: order.id });
  }

  private boxRow(
    orderId: number,
    box: CartBoxView,
    sourceOf: Map<number, number | null>,
  ) {
    return {
      orderId,
      boxId: sourceOf.get(box.id) ?? null,
      title: box.readyMade?.title ?? null,
      imagePath: box.readyMade?.imagePath ?? null,
      participants: box.participants,
      regularTotal: box.regularTotal,
      discountRate: box.discountRate,
      discount: box.regularTotal - box.finalTotal,
      finalTotal: box.finalTotal,
    };
  }
}

function isUniqueViolation(error: unknown, constraint: string): boolean {
  return (
    error instanceof QueryFailedError &&
    (error as QueryFailedError & { driverError: { constraint?: string } })
      .driverError.constraint === constraint
  );
}
