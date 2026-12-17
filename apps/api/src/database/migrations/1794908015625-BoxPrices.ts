import { MigrationInterface, QueryRunner } from 'typeorm';

export class BoxPrices1794908015625 implements MigrationInterface {
  name = 'BoxPrices1794908015625';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "box_price" ("boxId" integer NOT NULL, "adult" boolean NOT NULL, "participants" integer NOT NULL, "regularTotal" integer NOT NULL, "computedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_54bba9a2d679bdc26b6db666fa0" PRIMARY KEY ("boxId", "adult"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "box_price" ADD CONSTRAINT "FK_f633dfd7ca5f78a90d66c3d3f43" FOREIGN KEY ("boxId") REFERENCES "box"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "box_price" DROP CONSTRAINT "FK_f633dfd7ca5f78a90d66c3d3f43"`,
    );
    await queryRunner.query(`DROP TABLE "box_price"`);
  }
}
