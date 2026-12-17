import type { DataSourceOptions } from 'typeorm';
import type { Env } from '../config/env.validation';
import { ENTITIES } from './entities';

/**
 * The one connection definition, shared by DatabaseModule and the CLI
 * DataSource. The schema changes only through committed migrations, so
 * `synchronize` stays off everywhere.
 */
export function typeOrmOptions(env: Pick<Env, 'DATABASE_URL'>) {
  return {
    type: 'postgres',
    url: env.DATABASE_URL,
    entities: ENTITIES,
    migrationsTableName: 'migrations',
    synchronize: false,
  } satisfies DataSourceOptions;
}
