import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Whether the box came out full, next to its regular total: the fact packing
 * produced, so the list applies the box discount on read and a change to the
 * tiers in `libs/pricing` needs no reseed. Rows stored before it start as not
 * full (the regular total) until the next `api:seed` recomputes them.
 */
export class BoxPriceFull1795100000000 implements MigrationInterface {
  name = 'BoxPriceFull1795100000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "box_price" ADD "full" boolean`);
    await queryRunner.query(`UPDATE "box_price" SET "full" = false`);
    await queryRunner.query(
      `ALTER TABLE "box_price" ALTER COLUMN "full" SET NOT NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "box_price" DROP COLUMN "full"`);
  }
}
