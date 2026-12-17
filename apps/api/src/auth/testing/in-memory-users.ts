import { randomUUID } from 'node:crypto';
import { UserRole } from '@mixbox/contracts';
import { User } from '../../users/user.entity';
import type { NewUser, UsersService } from '../../users/users.service';

/** `UsersService` over an array, for unit tests that need no Postgres. */
export class InMemoryUsers implements Pick<
  UsersService,
  'create' | 'findBySupabaseId' | 'findById'
> {
  readonly rows: User[] = [];

  async create({ address, email, phone, role, ...names }: NewUser) {
    const user = Object.assign(new User(), {
      ...names,
      id: randomUUID(),
      email: email.toLowerCase(),
      role: role ?? UserRole.CUSTOMER,
      phone: phone ?? null,
      city: address?.city ?? null,
      street: address?.street ?? null,
      buildingNumber: address?.buildingNumber ?? null,
      marketingConsent: false,
      createdAt: new Date(),
      deletedAt: null,
    });
    this.rows.push(user);
    return user;
  }

  async findBySupabaseId(supabaseUserId: string) {
    return (
      this.rows.find(
        (u) => u.supabaseUserId === supabaseUserId && !u.deletedAt,
      ) ?? null
    );
  }

  async findById(id: string) {
    return this.rows.find((u) => u.id === id && !u.deletedAt) ?? null;
  }

  softDelete(id: string) {
    const user = this.rows.find((u) => u.id === id);
    if (user) user.deletedAt = new Date();
  }

  asService(): UsersService {
    return this as unknown as UsersService;
  }
}
