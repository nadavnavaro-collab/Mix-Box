import { UserRole } from '@mixbox/contracts';
import type { EntityManager } from 'typeorm';
import { User } from './user.entity';
import { UsersService } from './users.service';

/**
 * Only the service's own logic: how a `NewUser` becomes a row. What Postgres
 * does with the row (finders, soft delete, constraints) is proven against a
 * real database in users.int.spec.ts.
 */
const base = {
  supabaseUserId: '6f1c2b8e-3d4a-4b5c-9e7f-0a1b2c3d4e5f',
  email: 'dana@example.com',
  firstName: 'דנה',
  lastName: 'לוי',
};

/** The row `create` builds, as handed to the EntityManager. */
async function rowFor(input: Parameters<UsersService['create']>[0]) {
  const manager = {
    create: jest.fn((_entity: unknown, values: Partial<User>) =>
      Object.assign(new User(), values),
    ),
    save: jest.fn((user: User) => Promise.resolve(user)),
  };
  await new UsersService(manager as unknown as EntityManager).create(input);
  return manager.create.mock.calls[0][1];
}

describe('UsersService.create (auth-age-gate T1)', () => {
  // covers AC1: email stored lowercase
  it('stores the email lowercase', async () => {
    expect(
      (await rowFor({ ...base, email: 'Dana.Levi@Example.COM' })).email,
    ).toBe('dana.levi@example.com');
  });

  // covers AC1: a new account is a CUSTOMER, phone and address optional
  it('makes a customer with null phone and address when none are given', async () => {
    expect(await rowFor(base)).toEqual({
      ...base,
      role: UserRole.CUSTOMER,
      phone: null,
      city: null,
      street: null,
      buildingNumber: null,
    });
  });

  it('spreads the address into its three columns and keeps the phone', async () => {
    expect(
      await rowFor({
        ...base,
        phone: '0521234567',
        address: { city: 'תל אביב', street: 'דיזנגוף', buildingNumber: '12א' },
      }),
    ).toMatchObject({
      phone: '0521234567',
      city: 'תל אביב',
      street: 'דיזנגוף',
      buildingNumber: '12א',
    });
  });

  // covers AC5: seed:admin creates the local ADMIN row
  it('makes an admin only when asked to', async () => {
    expect((await rowFor({ ...base, role: UserRole.ADMIN })).role).toBe(
      UserRole.ADMIN,
    );
  });
});
