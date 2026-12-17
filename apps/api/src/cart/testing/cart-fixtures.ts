import { randomUUID } from 'node:crypto';
import type { BoxGroup } from '@mixbox/contracts';
import type { DataSource } from 'typeorm';
import { ProductVariant } from '../../catalog/entities/product-variant.entity';
import { Product } from '../../catalog/entities/product.entity';
import { User } from '../../users/user.entity';
import { hashCartToken, newCartToken } from '../cart-cookie';
import { CartBox } from '../entities/cart-box.entity';
import { CartItem } from '../entities/cart-item.entity';
import { Cart } from '../entities/cart.entity';

export interface SizeFields {
  price?: number;
  inStock?: number;
  isForSale?: boolean;
}

/**
 * Rows for the cart's integration tests on the seeded database. Each size is
 * new (a pack size no seed uses), so a test owns its price and stock.
 */
export class CartFixtures {
  private nextPack = 1000;

  constructor(private readonly db: DataSource) {}

  /** A seeded product of a core group, alcoholic or not. */
  async productOf(group: BoxGroup, alcoholic = false): Promise<Product> {
    return this.db.manager
      .createQueryBuilder(Product, 'product')
      .innerJoin('product.subcategory', 'subcategory')
      .innerJoin('subcategory.category', 'category')
      .where('category.boxGroup = :group', { group })
      .andWhere('category.isAlcoholic = :alcoholic', { alcoholic })
      .andWhere('product.isAdultThemed = false')
      .orderBy('product.id')
      .getOneOrFail();
  }

  async size(
    product: Product,
    { price = 1000, inStock = 10, isForSale = true }: SizeFields = {},
  ): Promise<ProductVariant> {
    return this.db.manager.save(
      this.db.manager.create(ProductVariant, {
        productId: product.id,
        itemsPerPack: this.nextPack++,
        contentPerItem: 1,
        price,
        inStock,
        isForSale,
      }),
    );
  }

  async userId(): Promise<string> {
    const { identifiers } = await this.db.manager.insert(User, {
      supabaseUserId: randomUUID(),
      email: `${randomUUID()}@example.com`,
      firstName: 'דנה',
      lastName: 'לוי',
    });
    return identifiers[0]['id'] as string;
  }

  /** A guest cart and the cookie token that opens it. */
  async guestCart(): Promise<{ cart: Cart; token: string; hash: string }> {
    const token = newCartToken();
    const hash = hashCartToken(token);
    const cart = await this.db.manager.save(
      this.db.manager.create(Cart, { guestTokenHash: hash }),
    );
    return { cart, token, hash };
  }

  async userCart(userId?: string): Promise<{ cart: Cart; userId: string }> {
    const owner = userId ?? (await this.userId());
    const cart = await this.db.manager.save(
      this.db.manager.create(Cart, { userId: owner }),
    );
    return { cart, userId: owner };
  }

  async loose(cart: Cart, variant: ProductVariant, quantity = 1) {
    return this.db.manager.save(
      this.db.manager.create(CartItem, {
        cartId: cart.id,
        variantId: variant.id,
        quantity,
      }),
    );
  }

  async box(
    cart: Cart,
    lines: [ProductVariant, number][],
    {
      boxId = null,
      participants = 6,
    }: { boxId?: number | null; participants?: number } = {},
  ): Promise<CartBox> {
    const box = await this.db.manager.save(
      this.db.manager.create(CartBox, { cartId: cart.id, boxId, participants }),
    );
    for (const [variant, quantity] of lines) {
      await this.db.manager.insert(CartItem, {
        cartId: cart.id,
        cartBoxId: box.id,
        variantId: variant.id,
        quantity,
      });
    }
    return box;
  }

  /** A save would stamp now() on `updatedAt`, so the column is written directly. */
  async touchedDaysAgo(cart: Cart, days: number) {
    await this.db.query(
      `UPDATE cart SET "updatedAt" = now() - make_interval(days => $2) WHERE id = $1`,
      [cart.id, days],
    );
  }
}
