import { MigrationInterface, QueryRunner } from 'typeorm';

export class UsersInit1795680000000 implements MigrationInterface {
  name = 'UsersInit1795680000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."user_role" AS ENUM('CUSTOMER', 'ADMIN')`,
    );
    await queryRunner.query(
      `CREATE TABLE "users" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "supabaseUserId" uuid NOT NULL, "email" character varying(254) NOT NULL, "role" "public"."user_role" NOT NULL DEFAULT 'CUSTOMER', "firstName" character varying(50) NOT NULL, "lastName" character varying(50) NOT NULL, "phone" character varying(10), "city" character varying(80), "street" character varying(80), "buildingNumber" character varying(10), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "UQ_users_supabase_user_id" UNIQUE ("supabaseUserId"), CONSTRAINT "CHK_users_address" CHECK (num_nulls("city", "street", "buildingNumber") IN (0, 3)), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "users"`);
    await queryRunner.query(`DROP TYPE "public"."user_role"`);
  }
}
