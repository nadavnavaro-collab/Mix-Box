import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { EntityManager } from 'typeorm';
import { refreshBoxPrices } from '../boxes/boxes.service';
import { seedBoxes } from '../boxes/seed/seed-boxes';
import { type CatalogSeed, seedCatalog } from '../catalog/seed/seed-catalog';
import { seedEventTypes } from '../questionnaire/seed/seed-event-types';

const readJson = <T>(path: string): T =>
  JSON.parse(readFileSync(join(__dirname, path), 'utf8'));

/**
 * Every seed step, in order: the catalog, the boxes that use it, the
 * boxes' "from" prices, then the event types that point at the boxes. `api:seed` and the integration tests both run this,
 * so the tests load the same database the seed builds. Run it inside one
 * transaction, so a bad box line rolls back the whole run.
 */
export async function seedAll(manager: EntityManager) {
  const catalog = readJson<CatalogSeed>('../catalog/seed/catalog.seed.json');
  await seedCatalog(manager, catalog);
  const boxes = await seedBoxes(
    manager,
    readJson<unknown>('../boxes/seed/boxes.seed.json'),
  );
  await refreshBoxPrices(manager);
  const eventTypes = await seedEventTypes(
    manager,
    readJson<unknown>('../questionnaire/seed/event-types.seed.json'),
  );
  return { catalog, boxes, eventTypes };
}
