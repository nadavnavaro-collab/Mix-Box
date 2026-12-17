import { DataSource } from 'typeorm';
import { ENTITIES } from '../../database/entities';
import { BoxRule } from './box-rule.entity';
import { Box } from './box.entity';

/** Builds the entity metadata without a database connection. */
async function metadata() {
  const dataSource = new DataSource({ type: 'postgres', entities: ENTITIES });
  await (
    dataSource as unknown as { buildMetadatas(): Promise<void> }
  ).buildMetadatas();
  return {
    box: dataSource.getMetadata(Box),
    rule: dataSource.getMetadata(BoxRule),
  };
}

describe('box entities', () => {
  it('limits fixedParticipants to null or at least 2', async () => {
    const { box } = await metadata();
    expect(box.checks.map((c) => c.expression)).toEqual([
      '"fixedParticipants" IS NULL OR "fixedParticipants" >= 2',
    ]);
  });

  it('keeps one rule per product in a box', async () => {
    const { rule } = await metadata();
    expect(
      rule.uniques.map((u) => [u.name, u.columns.map((c) => c.propertyName)]),
    ).toEqual([['UQ_box_rule_product', ['boxId', 'productId']]]);
  });

  it('checks amount, cap, group size and alternative', async () => {
    const { rule } = await metadata();
    const checks = Object.fromEntries(
      rule.checks.map((c) => [c.name, c.expression]),
    );
    expect(checks).toEqual({
      CHK_box_rule_amount: '"amount" > 0',
      CHK_box_rule_max_per_person:
        '"maxPerPerson" IS NULL OR "maxPerPerson" > 0',
      CHK_box_rule_group_size:
        '("quantityType" = \'PER_GROUP\') = ("groupSize" IS NOT NULL) AND ("groupSize" IS NULL OR "groupSize" >= 2)',
      CHK_box_rule_alternative:
        '"alternativeProductId" IS NULL OR "alternativeProductId" <> "productId"',
    });
  });

  it('cascades from the box, restricts the product, nulls a deleted alternative', async () => {
    const { rule } = await metadata();
    const onDelete = Object.fromEntries(
      rule.foreignKeys.map((fk) => [fk.columnNames[0], fk.onDelete]),
    );
    expect(onDelete).toEqual({
      boxId: 'CASCADE',
      productId: 'RESTRICT',
      alternativeProductId: 'SET NULL',
    });
  });
});
