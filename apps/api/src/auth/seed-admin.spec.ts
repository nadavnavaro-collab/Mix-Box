jest.mock('jose', () =>
  jest.requireActual('../testing/native-module').requireNative('jose'),
);

import { UserRole } from '@mixbox/contracts';
import { seedAdmin } from './seed-admin';
import { FakeAuthProvider } from './testing/fake-auth-provider';
import { InMemoryUsers } from './testing/in-memory-users';
import { type SignAccessToken, testTokens } from './testing/test-tokens';

/** Covers auth-age-gate AC5, T6: the only way an ADMIN is made. */
let sign: SignAccessToken;
beforeAll(async () => {
  ({ sign } = await testTokens());
});

let provider: FakeAuthProvider;
let users: InMemoryUsers;
const admin = { email: 'Admin@Example.com', password: 'admin-password' };

beforeEach(() => {
  provider = new FakeAuthProvider(sign);
  users = new InMemoryUsers();
});

const run = () => seedAdmin({ provider, users: users.asService(), ...admin });

describe('seedAdmin', () => {
  it('creates a confirmed identity and the local ADMIN row', async () => {
    const createUser = jest.spyOn(provider, 'createUser');
    await expect(run()).resolves.toBe('created');

    expect(createUser).toHaveBeenCalledWith(
      'admin@example.com',
      'admin-password',
    );
    expect(users.rows).toHaveLength(1);
    expect(users.rows[0]).toMatchObject({
      supabaseUserId: provider.identityOf('admin@example.com'),
      email: 'admin@example.com',
      role: UserRole.ADMIN,
      firstName: 'Admin',
      lastName: 'MIXBOX',
    });
  });

  it('does nothing the second time', async () => {
    await run();
    await expect(run()).resolves.toBe('exists');
    expect(users.rows).toHaveLength(1);
  });

  it('adds the local row when only the Supabase identity exists', async () => {
    await provider.createUser('admin@example.com', 'admin-password');
    await expect(run()).resolves.toBe('linked');
    expect(users.rows[0].role).toBe(UserRole.ADMIN);
  });

  it('leaves an existing customer as is: promoting is a separate, deliberate update', async () => {
    const { supabaseUserId } = await provider.createUser(
      'admin@example.com',
      'admin-password',
    );
    await users.create({
      supabaseUserId,
      email: 'admin@example.com',
      firstName: 'דנה',
      lastName: 'לוי',
    });
    await expect(run()).resolves.toBe('customer');
    expect(users.rows).toHaveLength(1);
    expect(users.rows[0].role).toBe(UserRole.CUSTOMER);
  });

  it('fails when the email exists in Supabase with another password', async () => {
    await provider.createUser('admin@example.com', 'another-password');
    await expect(run()).rejects.toThrow(/another password/);
    expect(users.rows).toEqual([]);
  });

  it('deletes the new identity when the local insert fails', async () => {
    jest.spyOn(users, 'create').mockRejectedValueOnce(new Error('db down'));
    await expect(run()).rejects.toThrow('db down');
    expect(provider.identityOf('admin@example.com')).toBeUndefined();
  });

  it('ends the session it opens to find an existing identity', async () => {
    await provider.createUser('admin@example.com', 'admin-password');
    const signOut = jest.spyOn(provider, 'signOut');
    await run();
    expect(signOut).toHaveBeenCalledWith(expect.any(String), 'local');
  });
});
