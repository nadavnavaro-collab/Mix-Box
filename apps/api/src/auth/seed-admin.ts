/**
 * seed:admin — creates the one ADMIN account, from ADMIN_EMAIL and
 * ADMIN_PASSWORD in .env. Safe to run again: an existing admin is left as is.
 *
 * Run from the repo root (there is no Nx target for it):
 *
 *   SWC_NODE_PROJECT=apps/api/tsconfig.app.json node -r @swc-node/register apps/api/src/auth/seed-admin.ts
 *
 * Needs the migrations applied (`npx nx run api:migration-run`) and the
 * Supabase keys in .env. Prints the outcome with the email masked.
 */
import 'reflect-metadata';
import { AuthErrorCode, UserRole } from '@mixbox/contracts';
import { HttpException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.validation';
import { UsersService } from '../users/users.service';
import type { AuthProvider } from './auth-provider';
import { maskEmail } from './mask-email';

export type SeedAdminResult =
  /** A new identity and a new ADMIN row. */
  | 'created'
  /** The identity existed (an earlier run that failed half way); the ADMIN row is added. */
  | 'linked'
  /** Already an admin: nothing to do. */
  | 'exists'
  /** The email belongs to a customer; promoting is an update of `users.role`, done on purpose. */
  | 'customer';

interface SeedAdminInput {
  provider: AuthProvider;
  users: UsersService;
  email: string;
  password: string;
}

const isEmailTaken = (error: unknown) =>
  error instanceof HttpException &&
  (error.getResponse() as { code?: string }).code === AuthErrorCode.EMAIL_TAKEN;

export async function seedAdmin({
  provider,
  users,
  email: rawEmail,
  password,
}: SeedAdminInput): Promise<SeedAdminResult> {
  const email = rawEmail.trim().toLowerCase();
  const newAdmin = (supabaseUserId: string) =>
    users.create({
      supabaseUserId,
      email,
      firstName: 'Admin',
      lastName: 'MIXBOX',
      role: UserRole.ADMIN,
    });

  let created: { supabaseUserId: string } | null = null;
  try {
    created = await provider.createUser(email, password);
  } catch (error) {
    if (!isEmailTaken(error)) throw error;
  }

  if (created) {
    try {
      await newAdmin(created.supabaseUserId);
      return 'created';
    } catch (error) {
      // As in registration: no identity without a business user.
      await provider.deleteUser(created.supabaseUserId).catch(() => undefined);
      throw error;
    }
  }

  // The identity exists: signing in is the one way to learn its id.
  const session = await provider.signIn(email, password).catch(() => {
    throw new Error(
      `${maskEmail(email)} exists in Supabase with another password; nothing changed`,
    );
  });
  await provider.signOut(session.accessToken, 'local').catch(() => undefined);

  const existing = await users.findBySupabaseId(session.supabaseUserId);
  if (!existing) {
    await newAdmin(session.supabaseUserId);
    return 'linked';
  }
  return existing.role === UserRole.ADMIN ? 'exists' : 'customer';
}

async function main() {
  const [{ default: dataSource }, { validateEnv }, { SupabaseAuthProvider }] =
    await Promise.all([
      import('../database/data-source'),
      import('../config/env.validation'),
      import('./supabase-auth.provider'),
    ]);
  const env = validateEnv(process.env);
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) {
    throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD in .env first');
  }
  const config = {
    get: (key: keyof Env) => env[key],
  } as unknown as ConfigService<Env, true>;

  await dataSource.initialize();
  try {
    const result = await seedAdmin({
      provider: new SupabaseAuthProvider(config),
      users: new UsersService(dataSource.manager),
      email: env.ADMIN_EMAIL,
      password: env.ADMIN_PASSWORD,
    });
    const said: Record<SeedAdminResult, string> = {
      created: 'created',
      linked: 'linked to the existing Supabase identity',
      exists: 'already exists; nothing changed',
      customer:
        'is a customer; nothing changed (promote by updating users.role)',
    };
    console.log(`Admin ${maskEmail(env.ADMIN_EMAIL)} ${said[result]}.`);
  } finally {
    await dataSource.destroy();
  }
}

if (require.main === module) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : 'seed:admin failed');
    process.exit(1);
  });
}
