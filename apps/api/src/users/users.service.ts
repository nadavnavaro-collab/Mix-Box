import { type AddressInput, UserRole } from '@mixbox/contracts';
import { Injectable } from '@nestjs/common';
import { InjectEntityManager } from '@nestjs/typeorm';
import type { EntityManager } from 'typeorm';
import { User } from './user.entity';

/** What registration (and `seed:admin`) knows about a new user. */
export interface NewUser {
  supabaseUserId: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  address?: AddressInput;
  /** Only `seed:admin` passes ADMIN; sign-up never does. */
  role?: UserRole;
}

/** What checkout may write to the profile; an absent field is left as it is. */
export interface CheckoutDetails {
  phone?: string;
  address?: AddressInput;
  marketingConsent?: true;
}

/**
 * The only code that reads or writes `users`. Ids are checked at the
 * boundary, not here: a route id goes through `ParseUUIDPipe`, and `sub`
 * through the access-token verifier. A malformed uuid that got this far is
 * refused by Postgres.
 */
@Injectable()
export class UsersService {
  constructor(@InjectEntityManager() private readonly manager: EntityManager) {}

  /**
   * Inserts the business user for a Supabase identity just created. A
   * database failure is passed on: the caller deletes that identity, so none
   * is left without a business user.
   */
  create({ address, email, phone, role, ...names }: NewUser): Promise<User> {
    const user = this.manager.create(User, {
      ...names,
      email: email.toLowerCase(),
      role: role ?? UserRole.CUSTOMER,
      phone: phone ?? null,
      city: address?.city ?? null,
      street: address?.street ?? null,
      buildingNumber: address?.buildingNumber ?? null,
    });
    return this.manager.save(user);
  }

  /** The user behind a token's `sub`; soft-deleted users are unknown. */
  findBySupabaseId(supabaseUserId: string): Promise<User | null> {
    return this.manager.findOne(User, { where: { supabaseUserId } });
  }

  /** The user by our own id; soft-deleted users are unknown. */
  findById(id: string): Promise<User | null> {
    return this.manager.findOne(User, { where: { id } });
  }

  /**
   * Inside the order's transaction (its `manager`), so a refused order
   * leaves the profile as it was.
   */
  async saveCheckoutDetails(
    manager: EntityManager,
    userId: string,
    { phone, address, marketingConsent }: CheckoutDetails,
  ): Promise<void> {
    const changes: Partial<User> = {
      ...(phone === undefined ? {} : { phone }),
      ...(address === undefined
        ? {}
        : {
            city: address.city,
            street: address.street,
            buildingNumber: address.buildingNumber,
          }),
      ...(marketingConsent ? { marketingConsent } : {}),
    };
    if (Object.keys(changes).length === 0) return;
    await manager.update(User, { id: userId }, changes);
  }
}
