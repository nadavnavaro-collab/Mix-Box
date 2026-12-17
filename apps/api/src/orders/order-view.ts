import {
  formatOrderNumber,
  FulfillmentMethod,
  type OrderItemView,
  type OrderView,
  PICKUP_POINT,
} from '@mixbox/contracts';
import type { EntityManager } from 'typeorm';
import { OrderBox } from './entities/order-box.entity';
import { OrderItem } from './entities/order-item.entity';
import type { Order } from './entities/order.entity';

const toItemView = (item: OrderItem): OrderItemView => ({
  id: item.id,
  variantId: item.variantId,
  productName: item.productName,
  productUrlName: item.productUrlName,
  sizeLabel: item.sizeLabel,
  unitPrice: item.unitPrice,
  quantity: item.quantity,
  lineTotal: item.lineTotal,
});

/** An order from its own rows only: history is never joined to the catalog. */
export function toOrderView(
  order: Order,
  boxes: OrderBox[],
  items: OrderItem[],
): OrderView {
  const delivery = order.method === FulfillmentMethod.DELIVERY;
  return {
    orderNumber: formatOrderNumber(order.orderNumber),
    status: order.status,
    createdAt: order.createdAt.toISOString(),
    method: order.method,
    phone: order.phone,
    address:
      delivery &&
      order.city !== null &&
      order.street !== null &&
      order.buildingNumber !== null
        ? {
            city: order.city,
            street: order.street,
            buildingNumber: order.buildingNumber,
            apartment: order.apartment,
            floor: order.floor,
            notes: order.deliveryNotes,
          }
        : null,
    pickupPoint: delivery ? null : PICKUP_POINT,
    boxes: boxes.map((box) => ({
      id: box.id,
      readyMade:
        box.title !== null && box.imagePath !== null
          ? { title: box.title, imagePath: box.imagePath }
          : null,
      participants: box.participants,
      items: items.filter((item) => item.orderBoxId === box.id).map(toItemView),
      regularTotal: box.regularTotal,
      discountRate: box.discountRate,
      discount: box.discount,
      finalTotal: box.finalTotal,
    })),
    items: items.filter((item) => item.orderBoxId === null).map(toItemView),
    totals: {
      regularTotal: order.regularTotal,
      discount: order.discount,
      deliveryFee: order.deliveryFee,
      total: order.total,
    },
  };
}

/** Two queries, rows in the order they were inserted (the cart's order). */
export async function readOrderView(
  manager: EntityManager,
  order: Order,
): Promise<OrderView> {
  const [boxes, items] = await Promise.all([
    manager.find(OrderBox, {
      where: { orderId: order.id },
      order: { id: 'ASC' },
    }),
    manager.find(OrderItem, {
      where: { orderId: order.id },
      order: { id: 'ASC' },
    }),
  ]);
  return toOrderView(order, boxes, items);
}
