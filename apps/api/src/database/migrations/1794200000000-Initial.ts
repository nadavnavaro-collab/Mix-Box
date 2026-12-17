import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * First migration. It creates no tables (the catalog arrives with
 * `shop-pdp`); running it proves the pipeline and creates the
 * `migrations` table that tracks every later migration.
 */
export class Initial1794200000000 implements MigrationInterface {
  name = 'Initial1794200000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`SELECT 1`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`SELECT 1`);
  }
}
