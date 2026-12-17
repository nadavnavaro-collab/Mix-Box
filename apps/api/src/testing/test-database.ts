import 'reflect-metadata';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { config } from 'dotenv';
import { DataSource, type MigrationInterface } from 'typeorm';
import { seedAll } from '../database/seed-all';
import { typeOrmOptions } from '../database/typeorm-options';

/**
 * Integration tests run on their own database, never the development one:
 * `TEST_DATABASE_URL` when set (CI), else the `.env` database with `_test`
 * added to its name. Every run rebuilds it from the migrations and the seed.
 */
export function testDatabaseUrl(): string {
  config({ quiet: true });
  if (process.env['TEST_DATABASE_URL']) return process.env['TEST_DATABASE_URL'];
  const url = process.env['DATABASE_URL'];
  if (!url) {
    throw new Error('Integration tests need TEST_DATABASE_URL or DATABASE_URL');
  }
  const parsed = new URL(url);
  parsed.pathname = `${parsed.pathname.replace(/^\//, '')}_test`;
  return parsed.toString();
}

const DB_NAME = /^[a-z0-9_]+$/;

/** Creates the test database next to the development one when it's missing (local runs). */
async function ensureDatabase(url: string) {
  const name = new URL(url).pathname.replace(/^\//, '');
  if (!DB_NAME.test(name))
    throw new Error(`Unexpected test database name "${name}"`);
  const admin = new URL(url);
  admin.pathname = '/postgres';
  const server = new DataSource({ type: 'postgres', url: admin.toString() });
  await server.initialize();
  try {
    const found = await server.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      [name],
    );
    if (found.length === 0) await server.query(`CREATE DATABASE "${name}"`);
  } finally {
    await server.destroy();
  }
}

/** Every committed migration class, in file order (their names start with a timestamp). */
async function migrations(): Promise<(new () => MigrationInterface)[]> {
  const dir = join(__dirname, '../database/migrations');
  const files = readdirSync(dir)
    .filter((file) => file.endsWith('.ts'))
    .sort();
  const loaded = await Promise.all(
    files.map(
      (file) =>
        import(join(dir, file)) as Promise<
          Record<string, new () => MigrationInterface>
        >,
    ),
  );
  return loaded.map((module) => Object.values(module)[0]);
}

/**
 * A fresh test database: dropped, built by the migrations (as production
 * is), and loaded by the same `seedAll` as `api:seed`. Returns the open connection.
 */
export async function prepareTestDatabase(): Promise<DataSource> {
  const url = testDatabaseUrl();
  if (!process.env['TEST_DATABASE_URL']) await ensureDatabase(url);
  const dataSource = new DataSource({
    ...typeOrmOptions({ DATABASE_URL: url }),
    migrations: await migrations(),
  });
  await dataSource.initialize();
  await dataSource.dropDatabase();
  await dataSource.runMigrations();
  await dataSource.transaction(seedAll);
  return dataSource;
}
