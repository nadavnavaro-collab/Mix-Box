import { randomUUID } from 'node:crypto';
import { NAME_MAX_LENGTH, UserRole } from '@mixbox/contracts';
import { type DataSource, QueryFailedError } from 'typeorm';
import { UsersInit1795680000000 } from '../database/migrations/1795680000000-UsersInit';
import { CartInit1796688000000 } from '../database/migrations/1796688000000-CartInit';
import { OrdersInit1797292800000 } from '../database/migrations/1797292800000-OrdersInit';
import { prepareTestDatabase } from '../testing/test-database';
import { User } from './user.entity';
import { UsersService } from './users.service';

/**
 * The `users` table on a real Postgres, built by the migrations: what the
 * database itself refuses, and what it deliberately allows.
 */
let db: DataSource;
let users: UsersService;

beforeAll(async () => {
  db = await prepareTestDatabase();
  users = new UsersService(db.manager);
}, 60_000);

afterAll(() => db?.destroy());

const newUser = (
  overrides: Partial<Parameters<UsersService['create']>[0]> = {},
) => ({
  supabaseUserId: randomUUID(),
  email: `${randomUUID()}@example.com`,
  firstName: 'דנה',
  lastName: 'לוי',
  ...overrides,
});

/** The Postgres error behind a failed insert, to tell constraints apart. */
async function violation(insert: Promise<unknown>) {
  const error = await insert.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(QueryFailedError);
  return (error as QueryFailedError & { driverError: { constraint?: string } })
    .driverError.constraint;
}

/** Inserts straight into the table, past the service's address shape. */
const insertRow = (values: Partial<User>) =>
  db.manager.insert(User, {
    supabaseUserId: randomUUID(),
    email: 'row@example.com',
    firstName: 'א',
    lastName: 'ב',
    ...values,
  });

describe('users on Postgres (auth-age-gate T1)', () => {
  it('the migrations build exactly what the entity describes', async () => {
    const pending = await db.driver.createSchemaBuilder().log();
    expect(pending.upQueries.map((q) => q.query)).toEqual([]);
  });

  // covers AC1
  it('creates a customer with a uuid id, a creation time and the email lowercase', async () => {
    const created = await users.create(
      newUser({ email: 'Dana.Levi@Example.COM' }),
    );
    const stored = await users.findById(created.id);

    expect(stored).toMatchObject({
      email: 'dana.levi@example.com',
      role: UserRole.CUSTOMER,
      phone: null,
      city: null,
      deletedAt: null,
    });
    expect(stored?.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(stored?.createdAt).toBeInstanceOf(Date);
  });

  // covers AC4: the guard loads the local user by the token's sub
  it('finds a user by supabaseUserId and by our own id', async () => {
    const created = await users.create(newUser());

    expect(await users.findBySupabaseId(created.supabaseUserId)).toMatchObject({
      id: created.id,
    });
    expect(await users.findById(created.id)).toMatchObject({
      supabaseUserId: created.supabaseUserId,
    });
  });

  // covers AC5: seed:admin creates the local ADMIN row
  it('stores an ADMIN when asked to', async () => {
    const created = await users.create(newUser({ role: UserRole.ADMIN }));
    expect((await users.findById(created.id))?.role).toBe(UserRole.ADMIN);
  });

  it('defaults the role to CUSTOMER when the row names none', async () => {
    const supabaseUserId = randomUUID();
    await insertRow({ supabaseUserId });
    expect((await users.findBySupabaseId(supabaseUserId))?.role).toBe(
      UserRole.CUSTOMER,
    );
  });

  it('keeps an address of all three fields', async () => {
    const created = await users.create(
      newUser({
        phone: '0521234567',
        address: { city: 'חיפה', street: 'הנביאים', buildingNumber: '12א' },
      }),
    );
    expect(await users.findById(created.id)).toMatchObject({
      phone: '0521234567',
      city: 'חיפה',
      street: 'הנביאים',
      buildingNumber: '12א',
    });
  });

  // covers AC6, AC10: supabaseUserId is the one link
  it('refuses a second user with the same supabaseUserId', async () => {
    const supabaseUserId = randomUUID();
    await users.create(newUser({ supabaseUserId }));
    expect(await violation(users.create(newUser({ supabaseUserId })))).toBe(
      'UQ_users_supabase_user_id',
    );
  });

  // covers AC6: Supabase owns the email's uniqueness, so ours doesn't check it
  it('lets two users share an email, in any case', async () => {
    const a = await users.create(newUser({ email: 'shared@example.com' }));
    const b = await users.create(newUser({ email: 'SHARED@example.com' }));
    expect(a.id).not.toBe(b.id);
    expect(
      await db.manager.countBy(User, { email: 'shared@example.com' }),
    ).toBe(2);
  });

  // covers AC1, AC10: the address is all three fields or none
  it.each<[string, Partial<User>]>([
    ['only the city', { city: 'חיפה' }],
    ['no building number', { city: 'חיפה', street: 'הנביאים' }],
    ['only the building number', { buildingNumber: '3' }],
  ])('refuses an address with %s', async (_, address) => {
    expect(await violation(insertRow(address))).toBe('CHK_users_address');
  });

  it('refuses a role outside the enum', async () => {
    await expect(
      db.query(
        `INSERT INTO "users" ("supabaseUserId", "email", "role", "firstName", "lastName") VALUES ($1, 'x@example.com', 'OWNER', 'א', 'ב')`,
        [randomUUID()],
      ),
    ).rejects.toThrow(/user_role/);
  });

  it('refuses a name over NAME_MAX_LENGTH characters', async () => {
    await expect(
      insertRow({ firstName: 'א'.repeat(NAME_MAX_LENGTH + 1) }),
    ).rejects.toThrow(QueryFailedError);
  });

  // covers AC6: a soft-deleted user is unknown to login and the guard
  it('leaves a soft-deleted user out of both finders, but keeps the row', async () => {
    const created = await users.create(newUser());
    await db.manager.softDelete(User, created.id);

    expect(await users.findBySupabaseId(created.supabaseUserId)).toBeNull();
    expect(await users.findById(created.id)).toBeNull();
    expect(
      await db.manager.findOne(User, {
        where: { id: created.id },
        withDeleted: true,
      }),
    ).not.toBeNull();
  });

  it('finds nobody for an unknown id', async () => {
    expect(await users.findBySupabaseId(randomUUID())).toBeNull();
    expect(await users.findById(randomUUID())).toBeNull();
  });

  // PR #52 review: the id is checked at the boundary (ParseUUIDPipe for a
  // route, the access-token verifier for `sub`), not in the data layer
  it('leaves a malformed id to the boundary: Postgres refuses it', async () => {
    await expect(users.findBySupabaseId('not-a-uuid')).rejects.toThrow(
      QueryFailedError,
    );
    await expect(users.findById('42')).rejects.toThrow(QueryFailedError);
  });

  // covers AC10: the migration runs and reverts; kept last, it drops the table.
  // Its own down/up, not undoLastMigration, so a later migration can't be the one undone.
  it('reverts the migration and runs it again', async () => {
    const tableAndType = async () =>
      (
        await db.query(
          `SELECT to_regclass('public.users') IS NOT NULL AS "table",
                  to_regtype('public.user_role') IS NOT NULL AS "type"`,
        )
      )[0] as { table: boolean; type: boolean };
    const migration = new UsersInit1795680000000();
    // The cart and the orders point at users, so they are reverted first, as migration:revert would
    const cart = new CartInit1796688000000();
    const orders = new OrdersInit1797292800000();
    const runner = db.createQueryRunner();
    try {
      await orders.down(runner);
      await cart.down(runner);
      await migration.down(runner);
      expect(await tableAndType()).toEqual({ table: false, type: false });

      await migration.up(runner);
      await cart.up(runner);
      await orders.up(runner);
      expect(await tableAndType()).toEqual({ table: true, type: true });
    } finally {
      await runner.release();
    }
    await expect(users.create(newUser())).resolves.toBeInstanceOf(User);
  });
});
