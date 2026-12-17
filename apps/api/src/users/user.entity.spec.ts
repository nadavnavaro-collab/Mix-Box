import {
  BUILDING_NUMBER_MAX_LENGTH,
  CITY_MAX_LENGTH,
  EMAIL_MAX_LENGTH,
  NAME_MAX_LENGTH,
  PHONE_MAX_LENGTH,
  STREET_MAX_LENGTH,
} from '@mixbox/contracts';
import { DataSource } from 'typeorm';
import { ENTITIES } from '../database/entities';
import { User } from './user.entity';

/** Builds the entity metadata without a database connection. */
async function metadata() {
  const dataSource = new DataSource({ type: 'postgres', entities: ENTITIES });
  await (
    dataSource as unknown as { buildMetadatas(): Promise<void> }
  ).buildMetadatas();
  return dataSource.getMetadata(User);
}

describe('User entity (auth-age-gate T1)', () => {
  it('is registered in the shared entity list as the users table', async () => {
    expect(ENTITIES).toContain(User);
    expect((await metadata()).tableName).toBe('users');
  });

  // covers AC6: supabaseUserId is the only link to the Supabase identity
  it('keeps supabaseUserId unique', async () => {
    const user = await metadata();
    expect(
      user.uniques.map((u) => [u.name, u.columns.map((c) => c.propertyName)]),
    ).toEqual([['UQ_users_supabase_user_id', ['supabaseUserId']]]);
  });

  // covers AC6: Supabase owns the email's uniqueness, ours is a display copy
  it('has no unique or index on email', async () => {
    const user = await metadata();
    const onEmail = [...user.uniques, ...user.indices].filter((u) =>
      u.columns.some((c) => c.propertyName === 'email'),
    );
    expect(onEmail).toEqual([]);
  });

  // covers AC1: the address is all three fields or none
  it('checks the address is all three fields or none', async () => {
    const user = await metadata();
    expect(user.checks.map((c) => [c.name, c.expression])).toEqual([
      [
        'CHK_users_address',
        'num_nulls("city", "street", "buildingNumber") IN (0, 3)',
      ],
    ]);
  });

  // covers AC6: soft delete, so TypeORM's finders leave deleted users out
  it('soft-deletes through deletedAt', async () => {
    const user = await metadata();
    expect(user.deleteDateColumn?.propertyName).toBe('deletedAt');
  });

  it('stores no password', async () => {
    const user = await metadata();
    expect(
      user.columns.filter((c) => /password/i.test(c.propertyName)),
    ).toEqual([]);
  });

  // PR #52 review: the columns take their lengths from the shared contract,
  // so the form, the DTOs and the table can't drift apart
  it('sizes the text columns by the shared length limits', async () => {
    const user = await metadata();
    const lengths = Object.fromEntries(
      user.columns
        .filter((c) => c.length)
        .map((c) => [c.propertyName, Number(c.length)]),
    );
    expect(lengths).toEqual({
      email: EMAIL_MAX_LENGTH,
      firstName: NAME_MAX_LENGTH,
      lastName: NAME_MAX_LENGTH,
      phone: PHONE_MAX_LENGTH,
      city: CITY_MAX_LENGTH,
      street: STREET_MAX_LENGTH,
      buildingNumber: BUILDING_NUMBER_MAX_LENGTH,
    });
  });
});
