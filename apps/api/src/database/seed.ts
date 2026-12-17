import 'reflect-metadata';
import dataSource from './data-source';
import { seedAll } from './seed-all';

/**
 * `npx nx run api:seed`: every step of `seedAll` in one transaction. Boxes
 * are insert-only; to reload them in development, revert and re-run the
 * migrations first.
 */
async function main() {
  await dataSource.initialize();
  try {
    const {
      catalog,
      boxes: { created, offSale },
      eventTypes,
    } = await dataSource.transaction(seedAll);
    const variantCount = catalog.products.reduce(
      (n, p) => n + p.variants.length,
      0,
    );
    console.log(
      `Seeded ${catalog.categories.length} categories, ${catalog.products.length} products, ${variantCount} variants; new boxes: ${created.join(', ') || 'none (existing boxes are left as they are)'}; new event types: ${eventTypes.join(', ') || 'none'}.`,
    );
    if (offSale.length > 0) {
      console.log(
        `Box rules whose preferred product is not for sale:\n  ${offSale.join('\n  ')}`,
      );
    }
  } finally {
    await dataSource.destroy();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
