import 'reflect-metadata';
import { config } from 'dotenv';
import { DataSource } from 'typeorm';
import { validateEnv } from '../config/env.validation';
import { typeOrmOptions } from './typeorm-options';

/** The DataSource for the TypeORM CLI (migration run / revert / generate / create). */
config({ quiet: true });

export default new DataSource({
  ...typeOrmOptions(validateEnv(process.env)),
  migrations: [__dirname + '/migrations/*.ts'],
});
