import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { Env } from '../config/env.validation';
import { typeOrmOptions } from './typeorm-options';

/** Migrations are never run on startup: `nx run api:migration-run` applies them. */
@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        ...typeOrmOptions({
          DATABASE_URL: config.get('DATABASE_URL', { infer: true }),
        }),
        migrationsRun: false,
      }),
    }),
  ],
})
export class DatabaseModule {}
